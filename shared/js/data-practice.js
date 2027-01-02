// Practice mode: made-up numbers, saved in this browser alone. The same functions as data-live.js, which talks to the shared database.
import { plusMonths, dayOf } from './ui.js?v=74';
import { clean, safeBoxes, tidyClose } from './cash.js?v=74';
const KEY = 'ops_practice';
const MADE_UP = { targets: { d20: 10, d10: 10, d5: 20, d1: 50, qtrs: 4, dimes: 2, nkls: 2, pennies: 2 }, counts: [], requests: [], notices: [], events: { events: [], updated: null }, forms: [], leases: [], closes: [], slips: [], locks: [], closing: {   // made-up standards; the owner types the real ones in Setup
  stations: [{ id: 1, name: 'POS 1', backup: true, standard: { 5000: 1, 2000: 5, 1000: 5, 500: 5, 100: 20 } }, { id: 2, name: 'POS 2', standard: { 5000: 1, 2000: 10, 1000: 5, 500: 10, 100: 30 } }, { id: 3, name: 'POS 3', standard: { 5000: 1, 2000: 10, 1000: 5, 500: 10, 100: 30 } }],
  bills: [5000, 2000, 1000, 500, 100], safe: [10000, 5000, 2000, 1000, 500, 100],
  coins: [{ name: 'Quarters', cents: 25, roll: 1000 }, { name: 'Dimes', cents: 10, roll: 500 }, { name: 'Nickels', cents: 5, roll: 200 }, { name: 'Pennies', cents: 1, roll: 50 }] }, upkeep: [
  { id: 1, active: true, name: 'Change light bulbs', every: 3, notes: '', who: '', next: '2027-03-27', plan: '', log: [{ id: 1, date: '2026-12-27', by: 'Owner', notes: '28 bulbs changed' }] },
  { id: 2, active: true, name: 'HVAC service', every: 3, notes: '', who: 'Sample HVAC Company', next: '', plan: '', log: [] }], items: [
  ...['Cleaning wipes', 'Clothing hangers', 'Hand sanitizer', 'Paper towels', 'Pens and markers', 'Price tags and labels', 'Rubber bands', 'Shopping bags, large', 'Shopping bags, small', 'Tape', 'Tissue paper', 'Trash bags'].map((name, i) => ({ id: i + 1, active: true, name, source: ['Sample Store A', 'Sample Store B', ''][i % 3], link: i % 3 ? '' : 'https://example.com/', lead: i % 3 ? '' : '1 to 3 days', notes: '' })),
  { id: 13, active: true, name: 'Receipt paper rolls', source: 'Sample Store A', link: 'https://example.com/', lead: '1 week', notes: 'Sample size' },
  { id: 14, active: true, name: 'Printer tape', source: 'Sample Store B', link: '', lead: '1 week', notes: 'Sample: half inch, black on white' }], people: [   // invented people and numbers only; real ones never go in this file. The emergency numbers are real and public, checked 2026-12-26:
  // cityofchesapeake.net/3729 (police), virginianaturalgas.com/contact-us, dominionenergy.com/Virginia/Report-Outage-or-Emergency
  { id: 6, kind: 'emergency', active: true, name: '911', about: 'Danger, fire, someone hurt, or a crime happening now', phone: '911', notes: 'Tell them where you are. An admin adds the store address here' },
  { id: 7, kind: 'emergency', active: true, name: 'Chesapeake Police, not an emergency', about: 'A shoplifter who already left, or anything else that is over and nobody is in danger', phone: '757-382-6161', notes: 'Day or night' },
  { id: 8, kind: 'emergency', active: true, name: 'Gas smell or leak', about: 'Get everyone outside first, then call from there', phone: '877-572-3342', notes: 'Virginia Natural Gas, 24 hours' },
  { id: 9, kind: 'emergency', active: true, name: 'Power out or wires down', about: 'Stay at least 30 feet away from any wire', phone: '866-366-4357', notes: 'Dominion Energy' },
  { id: 1, kind: 'owner', active: true, name: 'Sample Owner', about: 'Anything urgent about the store', phone: '757-555-0101', email: 'owner@example.com' },
  { id: 2, kind: 'service', active: true, name: 'Sample Internet Company', about: 'Internet or wifi is down', phone: '800-555-0102 ext 4', hours: '24 hours' },
  { id: 3, kind: 'service', active: true, name: 'Sample HVAC Company', about: 'Heating or air conditioning', phone: '757-555-0103', hours: 'Mon to Fri, 8 to 5' },
  { id: 5, kind: 'supplier', active: true, name: 'Sample Store A', about: 'Paper goods and cleaning', phone: '800-555-0105', email: 'orders@example.com', web: 'https://example.com/', notes: 'Sample rep: ask for the store desk' },
  { id: 4, kind: 'employee', active: true, name: 'Sample Employee', phone: '757-555-0104', email: 'employee@example.com', address: '1 Example Street, Chesapeake, VA' }] };
const read = () => { try { return { ...structuredClone(MADE_UP), ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return structuredClone(MADE_UP); } };
const write = d => localStorage.setItem(KEY, JSON.stringify(d));

// Three levels: staff, manager, admin. An admin can do everything a manager can.
export const me = { name: 'Practice staff', role: 'staff', get admin() { return this.role === 'admin'; }, get manager() { return this.role !== 'staff'; } };
export const session = { on: false };
export async function getCash() { const { targets, counts } = read(); return { targets, counts: counts.toReversed?.() ?? [...counts].reverse() }; }   // newest first
export async function saveCount({ counts, notes }) {   // only ever added to; the targets of the day are kept with it
  const d = read(), row = { id: d.counts.length + 1, at: new Date().toISOString(), by: me.name, counts, notes, targets: d.targets };
  d.counts.push(row); write(d); return row;
}
export async function markBankRun(id, done) {   // says who went and when; the count itself never changes
  const d = read(), c = d.counts.find(x => x.id === id);
  c.bank = done ? { by: me.name, at: new Date().toISOString() } : null; write(d); return c;
}
export async function clearCount(id, cleared) {   // hides the latest count on every phone, as in the old app; it stays under Earlier counts and can be put back
  const d = read(), c = d.counts.find(x => x.id === id);
  c.cleared = cleared ? { by: me.name, at: new Date().toISOString() } : null; write(d);
}
export async function saveTargets(targets) {   // the latest count is worked out again with the new targets; older ones, and one whose bank run is done, keep theirs
  if (!me.admin) throw new Error('Only an admin can change the targets.');
  const d = read(); d.targets = targets; if (d.counts.length && !d.counts.at(-1).bank) d.counts.at(-1).targets = targets; write(d);
}

// Everyone sees employees' name, phone, email and address. Notes about them go to admins only: the database must leave them out as well, hiding them on the screen is not enough.
export async function getPeople(kinds) {
  return read().people.filter(p => kinds.includes(p.kind) && (me.admin || !p.private) && (p.active || me.manager)).map(p => { if (p.kind !== 'employee' || me.admin) return p; const { notes, ...open } = p; return open; }).sort((a, b) => (b.phone === '911') - (a.phone === '911') || a.name.localeCompare(b.name));
}
export const getEmergency = () => getPeople(['emergency']);
export async function savePerson(p) {   // removed people are only marked, so they can be put back
  if (!me.manager) throw new Error('Only a manager or an admin can change contacts.');
  const d = read(), i = d.people.findIndex(x => x.id === p.id);
  if (d.people[i]?.private && !me.admin) throw new Error('That was not found. Go back and look again.');
  p = { ...p, private: me.admin && p.kind !== 'emergency' && !!p.private };   // "Admins only": the database never sends it to anyone else
  if (p.kind === 'employee' && !me.admin) p = { ...p, notes: d.people[i]?.notes ?? '' };   // a manager never sees these notes, so they stay as they were
  if (i >= 0 && p.kind === 'supplier' && d.people[i].name !== p.name) d.items.forEach(x => { if (x.source === d.people[i].name) x.source = p.name; });   // items follow a renamed supplier
  if (i >= 0) d.people[i] = p; else d.people.push({ ...p, id: Math.max(0, ...d.people.map(x => x.id)) + 1 });
  write(d);
}

// Any staff can ask and move a request along. The log says who did what, and nothing is erased.
export async function getRequests() { return read().requests; }
export async function saveRequest(r, did) {
  const d = read(), i = d.requests.findIndex(x => x.id === r.id);
  if (did === 'Removed' && !me.admin && r.log[0].by !== me.name) throw new Error('Only the person who asked or an admin can remove this.');
  const row = { ...r, id: r.id ?? Math.max(0, ...d.requests.map(x => x.id)) + 1, log: [...(r.log ?? []), { did, by: me.name, at: new Date().toISOString() }] };
  if (i >= 0) d.requests[i] = row; else d.requests.push(row);
  write(d);
}
export async function getNotices() { return read().notices; }
export async function saveNotice(n) {   // anyone can post, as in the old app; only the writer, a manager or an admin changes a notice, and buying notes are for managers and admins. Deleted means hidden.
  const d = read(), i = d.notices.findIndex(x => x.id === n.id), was = d.notices[i], at = new Date().toISOString();
  if (!me.manager && (n.buying || was?.buying)) throw new Error('Only a manager or an admin can write buying notes.');
  if (!me.manager && was && was.by !== me.name) throw new Error('Only the person who wrote this, a manager or an admin can change it.');
  if (was) d.notices[i] = { ...n, by: was.by, at: was.at, edited: at }; else d.notices.push({ ...n, id: Math.max(0, ...d.notices.map(x => x.id)) + 1, by: me.name, at });
  write(d);
}

// Supply items. Taken off the list means hidden from staff, never erased, so old requests still know what they were.
export async function getItems() { return read().items.sort((a, b) => a.name.localeCompare(b.name)); }
export async function saveItem(i) {
  if (!me.manager) throw new Error('Only a manager or an admin can change the supply items.');
  const d = read(), n = d.items.findIndex(x => x.id === i.id), row = { ...i, id: i.id ?? Math.max(0, ...d.items.map(x => x.id)) + 1 };
  if (n >= 0) d.items[n] = row; else d.items.push(row);
  write(d); return row;
}

// The event calendar, one list for both apps later. A whole upload is saved in one go or not at all. Taken off means marked, not erased.
export async function getEvents() { return read().events; }
export async function saveEvents(list) {
  if (!me.manager) throw new Error('Only a manager or an admin can change the calendar.');
  const d = read(), all = new Map(d.events.events.map(e => [e.id, e])); let next = Math.max(0, ...all.keys());
  for (const e of list) { const id = e.id ?? ++next; all.set(id, { ...e, id }); }
  d.events = { events: [...all.values()], updated: { by: me.name, at: new Date().toISOString() } }; write(d);
}
export async function saveEventNote(id, staff) { const d = read(); d.events.events.find(e => e.id === id).staff = staff; write(d); }

// Uploaded forms. Every version is kept. The PDFs are too big for the list, so they have their own place in the browser; later the shared file storage.
const files = work => new Promise((done, fail) => {
  const open = indexedDB.open('ops_forms', 1);
  open.onupgradeneeded = () => open.result.createObjectStore('pdf');
  open.onerror = () => fail(new Error('This browser did not allow keeping the file.'));
  open.onsuccess = () => { const t = open.result.transaction('pdf', 'readwrite'), r = work(t.objectStore('pdf')); t.oncomplete = () => { open.result.close(); done(r.result); }; t.onerror = t.onabort = () => { open.result.close(); fail(new Error('The file could not be kept.')); }; };
});
export async function getForms() { return read().forms; }
export async function getFormFile(id, v) { const f = await files(s => s.get(`${id}:${v}`)); if (!f) throw new Error('The file is missing.'); return f; }
export async function saveForm(f, pdf) {   // "first" is the version number of the form that came with the app, so uploads count on from there
  if (!me.manager) throw new Error('Only a manager or an admin can change the forms.');
  const id = f.id ?? Math.max(0, ...read().forms.map(x => x.id)) + 1, row = { ...f, id };
  if (pdf) {
    const v = Math.max(f.first ?? 0, ...f.versions.map(x => x.v)) + 1;
    await files(s => s.put(pdf, `${id}:${v}`));
    row.versions = [...f.versions, { v, by: me.name, at: new Date().toISOString() }]; row.use = v;
  }
  const d = read(), i = d.forms.findIndex(x => x.id === id);
  if (i >= 0) d.forms[i] = row; else d.forms.push(row);
  write(d);
}

// Regular upkeep. Logging a job sets when it is due again and ends a booked visit. Anyone can log or set a date; the list itself is for managers and admins.
const newestLog = t => [...t.log].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)[0];
const dueAgain = t => { const l = newestLog(t); return l && t.every ? plusMonths(l.date, t.every) : ''; };
const changeJob = (id, work) => { const d = read(), t = d.upkeep.find(x => x.id === id); work(t); write(d); };
export async function getUpkeep() { return read().upkeep; }
export async function saveUpkeep(t) {
  if (!me.manager) throw new Error('Only a manager or an admin can change this list.');
  const d = read(), i = d.upkeep.findIndex(x => x.id === t.id), was = d.upkeep[i], row = { next: '', plan: '', ...t, id: t.id ?? Math.max(0, ...d.upkeep.map(x => x.id)) + 1 };
  if (was && was.every !== row.every && !row.plan) row.next = dueAgain(row);
  if (i >= 0) d.upkeep[i] = row; else d.upkeep.push(row);
  write(d);
}
export async function logUpkeep(id, { date, notes }) {
  changeJob(id, t => {
    const early = t.plan && t.next > date;   // logging an older job must not wipe a visit that is still to come
    t.log.push({ id: Math.max(0, ...t.log.map(l => l.id)) + 1, date, notes, by: me.name, at: new Date().toISOString() });
    if (!early) { t.next = dueAgain(t); t.plan = ''; }
  });
}
export async function dateUpkeep(id, { next, plan }) { changeJob(id, t => { t.next = next; t.plan = plan; }); }
export async function unlogUpkeep(id) {
  changeJob(id, t => {
    const l = newestLog(t);
    if (!me.manager && l.by !== me.name) throw new Error('Only the person who logged this, a manager or an admin can remove it.');
    t.log = t.log.filter(x => x !== l); if (!t.plan) t.next = dueAgain(t);
  });
}

// Lease details: admins only, reading as well as writing
const adminsOnly = () => { if (!me.admin) throw new Error('Only an admin can see the lease details.'); };
export async function getLeases() { adminsOnly(); return read().leases; }
export async function saveLease(l) {   // removed ones are only marked
  adminsOnly();
  const d = read(), i = d.leases.findIndex(x => x.id === l.id);
  if (i >= 0) d.leases[i] = l; else d.leases.push({ ...l, id: Math.max(0, ...d.leases.map(x => x.id)) + 1 });
  write(d);
}

// The closing count's settings: stations, bills, coins, what a roll is worth, and each register's standard
export async function getClosing() { return read().closing; }
export async function saveStandards(by) {
  if (!me.admin) throw new Error('Only an admin can change the register standards.');
  const d = read(); d.closing.stations.forEach(s => { if (by[s.id]) s.standard = by[s.id]; }); write(d);
}

// Finished closings, one per day. Saving a day again keeps the earlier version with who and when, and each keeps the settings it was counted with.
export async function getCloses(before = '') {
  if (!me.admin) throw new Error('Only an admin can see the closings in the app.');
  const d = read(); return liveCloses(d).filter(c => !before || c.date < before).sort((a, b) => b.date.localeCompare(a.date)).map(c => ({ ...c, slip: d.slips.find(x => x.date === c.date) ?? null, v: { ...safeBoxes(safeOf(d, c.date)?.counts), ...c.v } }));
}
// For the store laptop, where anyone closing or opening may look at any day (owner, 2026-12-31)
// done: false means it was only saved automatically and nobody pressed Save closing. Older records have no mark and are finished.
const liveCloses = d => d.closes.filter(x => !x.cleared), isDone = c => c.done !== false, wasDone = c => isDone(c) || c.earlier.some(isDone);
const withMarks = c => ({ ...c, done: isDone(c), finished: wasDone(c), counted: wasDone(c) || Object.keys(c.v).some(k => /^\d+\.[brl]/.test(k)) });   // counted: good enough to open the registers from
export async function closeDays() { return liveCloses(read()).map(withMarks).map(({ date, by, at, done, finished, counted }) => ({ date, by, at, done, finished, counted })).sort((a, b) => b.date.localeCompare(a.date)); }
export async function closeFor(date) { const c = liveCloses(read()).find(x => x.date === date); return c ? withMarks(c) : null; }
// The opening slip belongs to the closing it starts from, so it can be filled in that night or on the next open day, whenever that is
export async function slipFor(date) { return read().slips.find(x => x.date === date) ?? null; }
const fresh = at => Date.now() - new Date(at) < 36e5;   // one laptop's automatic saves within the hour are one version
export async function saveSlip({ date, by, v, auto = false, base = null, laptop = '' }) {   // auto: as with the closing, never over a save it didn't start from
  const d = read(), old = d.slips.find(x => x.date === date); if (!auto && !by?.trim()) throw new Error('Type your name.');
  if (!d.closes.some(x => x.date === date)) throw new Error('There is no closing for that day.');
  if (auto && old && old.at !== base) return { conflict: { by: old.by, at: old.at } };
  const { earlier = [], ...last } = old ?? {}, same = old && !isDone(old) && old.laptop === laptop && fresh(old.at);
  const now = { date, by: (by ?? '').trim(), at: new Date().toISOString(), v: Object.fromEntries(Object.entries(v).filter(([, x]) => x)), done: !auto, laptop, earlier: !old ? [] : same ? earlier : [last, ...earlier] };
  d.slips = [...d.slips.filter(x => x.date !== date), now]; write(d); return now;
}
// One list of safe counts, whether typed on a phone (Cash count) or on the laptop
const safeOf = (d, date) => d.counts.filter(c => !c.cleared && dayOf(c.at) === date).at(-1) ?? null;
export async function safeFor(date) { const d = read(), c = safeOf(d, date), last = d.counts.filter(x => !x.cleared).at(-1); return { v: safeBoxes(c?.counts), by: c?.by ?? '', at: c?.at ?? '', done: !c || isDone(c), last: last ? { by: last.by, at: last.at, done: isDone(last) } : null }; }
// Counted at its own time, apart from the closing: neither one saves, finishes or clears the other (owner, 2026-12-31).
// auto: this laptop's unfinished count is updated while somebody types; a count anyone finished, or made elsewhere, is never touched. Boxes nobody typed stay empty until it is finished.
export async function saveSafe({ by, v, auto = false, laptop = '' }) {
  if (!auto && !by?.trim()) throw new Error('Type your name.');
  const typed = Object.fromEntries(Object.entries(v).filter(([k, x]) => k.startsWith('safe.') && x !== '').map(([k, x]) => [`d${Number(k.slice(5)) / 100}`, x])), some = Object.keys(typed).length;
  if (!auto && !some) throw new Error('Type the safe count first.');
  const d = read(), last = d.counts.at(-1), mine = last && !isDone(last) && last.laptop === laptop && !last.cleared && !last.bank && fresh(last.at) ? last : null, at = new Date().toISOString();
  if (!some) { if (mine) { mine.cleared = { by: 'the store laptop', at }; write(d); } return { by: '', at: '', done: true }; }
  const row = { at, by: (by ?? '').trim(), counts: auto ? typed : clean(typed), notes: '', targets: d.targets, done: !auto, laptop };
  if (mine) Object.assign(mine, row); else d.counts.push({ id: d.counts.length + 1, ...row });
  write(d); return { by: row.by, at, done: row.done };
}
export async function savedClose(date) { const c = liveCloses(read()).find(x => x.date === date); return c ? { by: c.by, at: c.at } : null; }   // the laptop only learns that it exists
export async function closers() { return read().people.filter(p => p.kind === 'employee' && p.active).map(p => p.name); }
// fix: { by, why }: a finished earlier day is corrected. It keeps its closer and its own standards. For the database: managers and admins only.
// auto: saved by itself while somebody types. That never replaces a save it didn't start from (base); then the closer decides, with Save closing.
// The same laptop's automatic saves within the hour are one version; anything else keeps the earlier one.
export async function saveClose({ date, by, v, buys, notes = '', auto = false, base = null, laptop = '', fix = null }) {
  if (fix && !fix.by?.trim()) throw new Error('Type your name: who is correcting it?');
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || date > dayOf(new Date())) throw new Error('Check the date.');
  if (!auto && !by?.trim()) throw new Error('Type who closed.');
  const { typed, lines } = tidyClose(v, buys, auto);
  if (!Object.keys(typed).length && !lines.length && !notes.trim()) throw new Error('Nothing is typed yet.');
  const d = read(), old = d.closes.find(x => x.date === date), { earlier = [], ...last } = old ?? {}; notLocked(d, date);
  if (auto && old && !old.cleared && old.at !== base) return { conflict: { by: old.by, at: old.at } };
  const same = old && !old.cleared && !isDone(old) && old.laptop === laptop && fresh(old.at);
  const now = { date, by: (by ?? '').trim(), at: new Date().toISOString(), v: typed, buys: lines, notes: notes.trim(), set: fix && old ? old.set : d.closing, ...(fix ? { fixed: { by: fix.by.trim(), why: (fix.why ?? '').trim(), at: new Date().toISOString() } } : {}), done: !auto, laptop, earlier: !old ? [] : same ? earlier : [last, ...earlier] };
  d.closes = [...d.closes.filter(x => x.date !== date), now]; write(d);
  return { by: now.by, at: now.at };
}
// Undo changes, or Start over, after an automatic save: back to the last finished version, or to an empty day. What was typed stays among the earlier versions.
export async function undoClose(date) {
  const d = read(), old = d.closes.find(x => x.date === date); if (!old || old.cleared || isDone(old)) return; notLocked(d, date);
  const { earlier, ...last } = old, i = earlier.findIndex(isDone);
  const now = i >= 0 ? { ...earlier[i], earlier: [last, ...earlier.filter((_, n) => n !== i)] } : { ...last, v: {}, buys: [], notes: '', cleared: true, at: new Date().toISOString(), earlier: [last, ...earlier] };
  d.closes = [...d.closes.filter(x => x.date !== date), now]; write(d);
}
// Locking a month that is over: none of its closings can be saved, corrected or undone. In practice mode every admin plays the one person who can unlock.
const lockOf = (d, ym) => d.locks.find(l => l.month === ym && !l.opened), monthName = ym => new Date(`${ym}-01T12:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
const notLocked = (d, date) => { if (lockOf(d, date.slice(0, 7))) throw new Error(`${monthName(date.slice(0, 7))} is locked. Its closings can't be changed.`); };
// The safe count that goes with a month end: the last finished one of the last closing's day, or else the first one after it, before another day is closed
const monthSafe = (d, ym) => {
  const days = liveCloses(d).map(c => c.date).sort(), last = days.filter(x => x.startsWith(ym)).at(-1), upto = days.find(x => x > last), good = d.counts.filter(c => !c.cleared && isDone(c)); if (!last) return null;
  return good.filter(c => dayOf(c.at) === last).at(-1) ?? good.find(c => dayOf(c.at) > last && (!upto || dayOf(c.at) <= upto)) ?? null;
};
export async function lockedMonths() { return read().locks.filter(l => !l.opened).map(l => l.month).sort().reverse(); }
export async function monthEnd(ym) {
  if (!me.admin) throw new Error('Only an admin can see the month end.');
  const d = read(), l = lockOf(d, ym); return { lock: l ? { at: l.at, by: l.by } : null, safe: l ? l.safe : monthSafe(d, ym), may: true, who: me.name, before: d.locks.filter(x => x.month === ym && x.opened).reverse().map(({ at, by, opened, openedBy, why }) => ({ at, by, opened, openedBy, why })) };
}
export async function lockMonth(ym) {
  if (!me.admin) throw new Error('Only an admin can lock a month.'); if (ym >= dayOf(new Date()).slice(0, 7)) throw new Error('A month can be locked once it is over.');
  const d = read(); if (!liveCloses(d).some(c => c.date.startsWith(ym))) throw new Error('There is no closing in that month.');
  if (!lockOf(d, ym)) { d.locks.push({ month: ym, at: new Date().toISOString(), by: me.name, safe: monthSafe(d, ym) }); write(d); } return monthEnd(ym);
}
export async function unlockMonth(ym, why) {
  if (!me.admin) throw new Error('Only an admin can unlock a month.'); if (!why?.trim()) throw new Error('Type why it has to be unlocked.');
  const d = read(), l = lockOf(d, ym); if (l) { Object.assign(l, { opened: new Date().toISOString(), openedBy: me.name, why: why.trim() }); write(d); } return monthEnd(ym);
}
