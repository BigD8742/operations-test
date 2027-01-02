// The shared database. Same functions as data-practice.js, so the screens don't know the difference.
// Who may do what, names, times and keeping earlier versions are all decided in the database (supabase/ops-01…), never here.
import { supabaseApi } from './api.js?v=74';
import { clean, safeBoxes, tidyClose } from './cash.js?v=74';
const cfg = window.OPS_CONFIG ?? {}, sheet = location.pathname.includes('/closing/');
// The closing page has its own sign-in, so a person signed in to the app on a store laptop doesn't become the laptop, or the other way round
const api = supabaseApi(cfg, `ops-${sheet ? 'closing-' : ''}session-${cfg.env}`), run = api.run;

export const me = { name: '', role: 'staff', get admin() { return this.role === 'admin'; }, get manager() { return this.role === 'manager' || this.role === 'admin'; } };
const fits = who => {
  if (!who) throw new Error('This login is not on the active staff list. Ask an admin to add you.');
  if (sheet && who.level === 'staff') throw new Error('This login can\'t open the closing sheet. Use the store laptop\'s login, or a manager\'s or admin\'s.');
  if (!sheet && who.level === 'laptop') throw new Error('That is a store laptop\'s login. It only opens the closing page.');
};
export const session = {
  on: true, signedIn: api.signedIn, signOut: () => { me.name = ''; me.role = 'staff'; return api.signOut(); },
  signIn: async (email, password) => { await api.signIn(email, password); await session.enter(); },
  enter: async () => { const who = await run('ops_me'); try { fits(who); } catch (e) { await api.signOut(); throw Object.assign(e, { signedOut: true }); } me.name = who.name; me.role = who.level; }
};

// One mark for each thing sent. When the answer got lost and the same thing is sent again, the database sees the mark and saves it once.
let sent = {};
const mark = (what, x) => { const text = JSON.stringify(x); if (sent[what]?.text !== text) sent[what] = { text, key: crypto.randomUUID() }; return sent[what].key; };

export const getCash = () => run('ops_cash');
export async function saveCount({ counts, notes }) { const row = await run('ops_save_count', { p_counts: counts, p_notes: notes, p_key: mark('count', [counts, notes]) }); delete sent.count; return row; }
export const markBankRun = (id, done) => run('ops_mark_count', { p_id: id, p_what: 'bank', p_on: done });
export const clearCount = (id, cleared) => run('ops_mark_count', { p_id: id, p_what: 'cleared', p_on: cleared });
export const saveTargets = targets => run('ops_save_targets', { p_targets: targets });

export const getClosing = () => run('ops_closing');
export const saveStandards = by => run('ops_save_standards', { p: by });
export const getCloses = async (before = null) => (await run('ops_closes', { p_before: before })).map(c => ({ ...c, v: { ...safeBoxes(c.safe), ...c.v } }));
export const closeDays = () => run('ops_close_days');
export const closeFor = date => run('ops_close_for', { p_day: date });
export const slipFor = date => run('ops_slip_for', { p_day: date });
export const closers = () => run('ops_names');
export async function savedClose(date) { const c = await closeFor(date); return c ? { by: c.by, at: c.at } : null; }

// An automatic save whose answer got lost looks like somebody else's. If it was this laptop's own unfinished one, carry on from it.
const carryOn = async (send, look, base, laptop) => {
  const r = await send(base); if (!r.conflict) return r;
  const there = await look(); return there && there.laptop === laptop && there.done === false && there.at !== base ? send(there.at) : r;
};
export async function saveClose({ date, by, v, buys, notes = '', auto = false, base = null, laptop = '', fix = null }) {
  const { typed, lines } = tidyClose(v, buys, auto), args = { p_day: date, p_by: by ?? '', p_v: typed, p_buys: lines, p_notes: notes, p_auto: auto, p_laptop: laptop, p_fix: fix && { why: fix.why ?? '' } };
  // On the laptop's own login a correction needs a manager or an admin: signed in for this one save, then out again
  if (fix && me.role === 'laptop') {
    return api.once(fix.email, fix.password, async as => {
      const who = await as('ops_me'); if (who?.level !== 'manager' && who?.level !== 'admin') throw new Error('Only a manager or an admin can correct a finished day.');
      return as('ops_save_close', { ...args, p_base: base });
    });
  }
  const send = b => run('ops_save_close', { ...args, p_base: b }, { last: true });
  return auto ? carryOn(send, () => closeFor(date), base, laptop) : send(base);
}
export const undoClose = date => run('ops_undo_close', { p_day: date });
export async function saveSlip({ date, by, v, auto = false, base = null, laptop = '' }) {
  const typed = Object.fromEntries(Object.entries(v).filter(([, x]) => x).map(([k, x]) => [k, String(x)])), send = b => run('ops_save_slip', { p_day: date, p_by: by ?? '', p_v: typed, p_auto: auto, p_base: b, p_laptop: laptop }, { last: true });
  return auto ? carryOn(send, () => slipFor(date), base, laptop) : send(base);
}
export async function safeFor(date) {
  const { count: c, last } = await run('ops_safe_for', { p_day: date });
  return { v: safeBoxes(c?.counts), by: c?.by ?? '', at: c?.at ?? '', done: !c || c.done, last: last ? { by: last.by, at: last.at, done: last.done } : null };
}
export async function saveSafe({ by, v, auto = false, laptop = '' }) {
  const typed = Object.fromEntries(Object.entries(v).filter(([k, x]) => k.startsWith('safe.') && x !== '').map(([k, x]) => [`d${Number(k.slice(5)) / 100}`, x])), counts = auto || !Object.keys(typed).length ? typed : clean(typed);
  const c = await run('ops_save_safe', { p_by: by ?? '', p_counts: counts, p_auto: auto, p_laptop: laptop, p_key: mark('safe', [by, counts, auto]) }, { last: true }); delete sent.safe;
  return c ? { by: c.by, at: c.at, done: c.done } : { by: '', at: '', done: true };
}

// Locking a month (ops-05). Before that setup file is run there is no lock: the laptops go on as before, and the month page says what is missing.
let noLock = false; const unlessMissing = (f, none) => f.catch(e => { if (e.status !== 404) throw e; noLock = true; return none; });
export const lockedMonths = async () => (noLock ? [] : unlessMissing(run('ops_locked_months'), []));
export const monthEnd = ym => unlessMissing(run('ops_month', { p_month: `${ym}-01` }), null);
export const lockMonth = ym => run('ops_lock_month', { p_month: `${ym}-01` });
export const unlockMonth = (ym, why) => run('ops_unlock_month', { p_month: `${ym}-01`, p_why: why });

// Backups (ops-02)
export const lastBackup = () => run('ops_last_backup');
export const makeBackup = () => run('ops_make_backup', {}, { slow: true });
export const backupSaved = (takenAt, closings) => run('ops_backup_saved', { p_taken_at: takenAt, p_closings: closings });
export const loadBackup = file => run('ops_load_backup', { p_file: file }, { slow: true });

// The store's lists (ops-03). Each record has a number that goes up with every change (rev). It is sent back with a save, so an old copy never wipes what a colleague just did.
const seen = new Map();   // the records as the screens got them
const remember = list => { list.forEach(r => seen.set(r.id, r)); return list; };
const list = async kind => remember(await run('ops_list', { p_kind: kind }));
const byName = (a, b) => a.name.localeCompare(b.name);
// what: names the thing for its mark, so one sent twice after a lost answer is saved once
const change = async (f, args, opts) => { const saved = await run(f, { ...args, p_key: mark(f, args) }, opts); delete sent[f]; if (saved?.id) seen.set(saved.id, saved); return saved; };
const save = (kind, { id = null, rev = null, ...p }, did) => change('ops_save', { p_kind: kind, p_id: id, p_rev: rev, p, ...(did ? { p_did: did } : {}) });

export const getPeople = async kinds => (await list('person')).filter(p => kinds.includes(p.kind)).sort((a, b) => (b.phone === '911') - (a.phone === '911') || byName(a, b));
export const savePerson = p => save('person', p);
export const getEmergency = () => api.open('ops_emergency');
export const getRequests = () => list('request');
export const saveRequest = (r, did) => save('request', r, did);
export const getNotices = () => list('notice');
export const saveNotice = n => save('notice', n);
export const getItems = async () => (await list('item')).sort(byName);
export const saveItem = i => save('item', i);
export const getLeases = () => list('lease');
export const saveLease = l => save('lease', l);
export const getUpkeep = () => list('upkeep');
export const saveUpkeep = t => save('upkeep', t);
const job = (id, what, p = {}) => change('ops_upkeep', { p_id: id, p_rev: seen.get(id)?.rev ?? null, p_what: what, p });
export const logUpkeep = (id, { date, notes }) => job(id, 'log', { date, notes });
export const dateUpkeep = (id, { next, plan }) => job(id, 'date', { next, plan });
export const unlogUpkeep = id => job(id, 'unlog');
export async function getEvents() { const events = await list('event'); return { events, updated: events.map(e => e.changed).filter(Boolean).sort((a, b) => b.at.localeCompare(a.at))[0] ?? null }; }
export const saveEvents = events => change('ops_save_events', { p_list: events });
export const saveEventNote = (id, staff, was) => run('ops_event_note', { p_id: id, p_was: was, p_text: staff });   // was: the note they started from
export const getForms = () => list('form');
export async function getFormFile(id, v) { const t = atob(await run('ops_form_file', { p_form: id, p_v: v }, { slow: true })); return new Blob([Uint8Array.from(t, c => c.charCodeAt(0))], { type: 'application/pdf' }); }
const base64 = file => new Promise((done, fail) => { const r = new FileReader(); r.onload = () => done(r.result.split(',')[1]); r.onerror = () => fail(new Error('The file could not be read. Please pick it again.')); r.readAsDataURL(file); });
export const saveForm = async ({ id = null, rev = null, ...p }, pdf) => change('ops_save_form', { p_id: id, p_rev: rev, p, p_pdf: pdf ? await base64(pdf) : null }, { slow: true });

export const getLevels = () => run('ops_levels');
export const setManager = (id, on) => run('ops_set_manager', { p_staff: id, p_on: on });
export const setLaptop = (email, name, on) => run('ops_set_laptop', { p_email: email, p_name: name, p_on: on });
