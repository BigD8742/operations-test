// Where the app keeps its records. For now only practice mode: made-up numbers, saved in this browser alone.
// The screens only use these functions, so the shared database can take their place later without changing the screens.
import { plusMonths } from './ui.js?v=36';
const KEY = 'ops_practice';
const MADE_UP = { targets: { d20: 10, d10: 10, d5: 20, d1: 50, qtrs: 4, dimes: 2, nkls: 2, pennies: 2 }, counts: [], requests: [], notices: [], events: { events: [], updated: null }, forms: [], leases: [], upkeep: [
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
  return read().people.filter(p => kinds.includes(p.kind) && (p.active || me.admin)).map(p => { if (p.kind !== 'employee' || me.admin) return p; const { notes, ...open } = p; return open; }).sort((a, b) => (b.phone === '911') - (a.phone === '911') || a.name.localeCompare(b.name));
}
export async function savePerson(p) {   // removed people are only marked, so they can be put back
  if (!me.admin) throw new Error('Only an admin can change contacts.');
  const d = read(), i = d.people.findIndex(x => x.id === p.id);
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
