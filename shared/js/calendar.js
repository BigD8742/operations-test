// Reading a calendar file, and comparing it with the events already in the app. No screens here, so it can be tested on its own.
export const PARTS = ['name', 'start', 'end', 'type', 'notes'];
const plain = s => s.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9%&]+/g, ' ').trim();

// Excel saves CSV files in two different ways of writing letters like ’
export function decode(bytes) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('windows-1252').decode(bytes); }
}
function table(text) {
  const rows = [[]]; let cell = '', quoted = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === ',') { rows.at(-1).push(cell.trim()); cell = ''; }
    else if (c === '\n') { rows.at(-1).push(cell.trim()); cell = ''; rows.push([]); }
    else if (c !== '\r') cell += c;
  }
  rows.at(-1).push(cell.trim());
  return rows;
}
// 1/9/2027, 1/9/27 or 2027-01-09. A day that doesn't exist, like 2/30, gives null.
export function readDate(t) {
  let m = /^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})$/.exec(t), y, mo, d;
  if (m) [y, mo, d] = [m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]), Number(m[1]), Number(m[2])];
  else if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t))) [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  else return null;
  const x = new Date(Date.UTC(y, mo - 1, d));
  return x.getUTCMonth() === mo - 1 && x.getUTCDate() === d ? x.toISOString().slice(0, 10) : null;
}
const COLUMNS = { start: ['date', 'start', 'start date'], end: ['end date', 'end'], name: ['event name', 'event', 'name'], type: ['event type', 'type'], notes: ['notes', 'note'] };
export function readCalendar(text) {
  const rows = table(text), head = rows[0].map(plain), at = Object.fromEntries(Object.entries(COLUMNS).map(([k, names]) => [k, head.findIndex(h => names.includes(h))]));
  if (at.start < 0 || at.name < 0) throw new Error('The first line needs the column names: Date, End Date, Event Name, Event Type, Notes.');
  const events = [], problems = [], seen = new Set();
  rows.slice(1).forEach((r, n) => {
    if (r.every(c => !c)) return;
    const get = k => (at[k] < 0 ? '' : r[at[k]] ?? ''), start = readDate(get('start')), end = get('end') ? readDate(get('end')) : start, name = get('name'), wrong = [];
    if (!name) wrong.push('no event name');
    if (!start) wrong.push(`the date "${get('start')}" can't be read`); else if (!end) wrong.push(`the end date "${get('end')}" can't be read`); else if (end < start) wrong.push('it ends before it starts');
    if (wrong.length) { problems.push(`Line ${n + 2}${name ? `, ${name}` : ''}: ${wrong.join(', ')}`); return; }
    const key = `${plain(name)}|${start}`;
    if (!seen.has(key)) { seen.add(key); events.push({ name, start, end, type: get('type'), notes: get('notes') }); }
  });
  if (!events.length && !problems.length) throw new Error('There are no events in this file.');
  return { events, problems };
}

// "from" is what the last file said about an event. Comparing three ways tells a change in the file from a change made in the app:
// only what changed in the file is offered, and an event changed in the app is never overwritten unless the person ticks it.
export function compareCalendar(existing, rows) {
  const days = (a, b) => Math.abs(new Date(a) - new Date(b)) / 864e5, base = e => e.from ?? e, left = new Set(existing), pairs = new Map();
  const same = (e, r) => plain(base(e).name) === plain(r.name) || plain(e.name) === plain(r.name);
  for (const r of rows) { const e = [...left].find(x => same(x, r) && (base(x).start === r.start || x.start === r.start)); if (e) { pairs.set(r, e); left.delete(e); } }
  // Moved: the same name, nearest pairs first, at most 45 days away (names like 50% Off Clearance come back every season)
  const near = rows.filter(r => !pairs.has(r)).flatMap(r => [...left].filter(e => same(e, r)).map(e => ({ r, e, d: days(base(e).start, r.start) }))).filter(x => x.d <= 45).sort((a, b) => a.d - b.d);
  for (const { r, e } of near) if (!pairs.has(r) && left.has(e)) { pairs.set(r, e); left.delete(e); }
  const out = { added: [], changed: [], gone: [], kept: [], same: [] };
  for (const r of rows) {
    const e = pairs.get(r);
    if (!e) { out.added.push({ row: r, tick: true }); continue; }
    const inFile = PARTS.filter(k => r[k] !== base(e)[k]), differs = inFile.filter(k => r[k] !== e[k]);
    if (differs.length) { const mine = differs.some(k => e[k] !== base(e)[k]) || !e.from; out.changed.push({ row: r, event: e, differs, mine, tick: !mine && !e.removed }); }
    else (e.removed || PARTS.some(k => r[k] !== e[k]) ? out.kept : out.same).push({ row: r, event: e });
  }
  const years = new Set(rows.map(r => r.start.slice(0, 4)));
  out.gone = [...left].filter(e => !e.removed && years.has(e.start.slice(0, 4))).map(event => ({ event, tick: false }));
  return out;
}
// What to save. Every matched event remembers this file, also the ones that were not ticked, so the same question isn't asked again.
export function applyCalendar(c) {
  return [
    ...c.added.filter(x => x.tick).map(x => ({ ...x.row, from: x.row })),
    ...c.changed.map(x => ({ ...x.event, ...(x.tick ? { ...Object.fromEntries(x.differs.map(k => [k, x.row[k]])), removed: false } : {}), from: x.row })),
    ...[...c.kept, ...c.same].map(x => ({ ...x.event, from: x.row })),
    ...c.gone.filter(x => x.tick).map(x => ({ ...x.event, removed: true }))
  ];
}
