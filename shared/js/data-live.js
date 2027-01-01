// The shared database. Same functions as data-practice.js, so the screens don't know the difference.
// Who may do what, names, times and keeping earlier versions are all decided in the database (supabase/ops-01…), never here.
import { supabaseApi } from './api.js?v=65';
import { clean, safeBoxes, tidyClose } from './cash.js?v=65';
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
  on: true, signedIn: api.signedIn, signOut: api.signOut,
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

// Backups (ops-02)
export const lastBackup = () => run('ops_last_backup');
export const makeBackup = () => run('ops_make_backup');
export const backupSaved = (takenAt, closings) => run('ops_backup_saved', { p_taken_at: takenAt, p_closings: closings });
export const loadBackup = file => run('ops_load_backup', { p_file: file });

export const getLevels = () => run('ops_levels');
export const setManager = (id, on) => run('ops_set_manager', { p_staff: id, p_on: on });
export const setLaptop = (email, name, on) => run('ops_set_laptop', { p_email: email, p_name: name, p_on: on });
