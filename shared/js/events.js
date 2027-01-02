// The store's event calendar. Everyone reads it and can add a note; managers and admins upload, add, change and take off.
import { $, esc, start, keepFresh, screenNo, today, day, dayOf } from './ui.js?v=74';
import { me, getEvents, saveEvents, saveEventNote } from './data.js?v=74';
import { decode, readCalendar, compareCalendar, applyCalendar } from './calendar.js?v=74';

const TYPES = ['Sales Event', 'Clearance', 'Buy Drive', 'Drop', 'Holiday', 'Other'];
const at12 = d => `${d}T12:00`;
const when = e => (e.end === e.start ? day(at12(e.start)) : `${day(at12(e.start))} to ${day(at12(e.end))}`);
const month = d => new Date(at12(d)).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
const now = e => e.start <= today() && e.end >= today();
const byDate = (a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : a.name.localeCompare(b.name));
const failed = (e, what = 'Not saved') => { $('#ask').innerHTML = `<p class="note" role="alert">${esc(what)}. ${esc(e.message)}</p>`; };

// For Home: what is on now, else what comes next. Month-long buy drives only count when nothing else is near.
export async function nextEvent() {
  const list = (await getEvents()).events.filter(e => !e.removed && e.end >= today()).sort(byDate), short = list.filter(e => e.type !== 'Buy Drive'), e = short.find(now) ?? short[0] ?? list[0];
  return e ? `${now(e) ? 'Now' : 'Next'}: ${e.name}, ${when(e)}` : '';
}

// One month at a time, like the old app: colors by type, tap an event to open it right there. Searching looks through the whole calendar.
const COLORS = [['sales', 'Sales Event', /sales|drop/i], ['buy', 'Buy Drive', /buy/i], ['clear', 'Clearance', /clearance/i], ['other', 'Other', /./]];
const color = e => COLORS.find(([, , is]) => is.test(e.type || 'x'))[0];
const step = (m, n) => { const d = new Date(`${m}-15T12:00`); d.setMonth(d.getMonth() + n); return dayOf(d).slice(0, 7); };
// shown: what is on the screen now, when it only looks for news. Nothing moves unless something changed, and never while a note is being typed.
export async function events(back, view = { month: today().slice(0, 7) }, shown = null) {   // view: the month, and the event that is open
  const typing = () => !!$('#main textarea'); if (shown && typing()) return;
  const again = more => events(back, { ...view, ...more }), at = shown ? screenNo : start('Events', '<p class="muted">Loading…</p>', back);
  const got = await getEvents(), { events: all, updated } = got, text = today() + JSON.stringify(got);
  if (at !== screenNo || (shown && (typing() || text === shown))) return;
  const place = shown && { y: scrollY, words: $('#find').value, inFind: document.activeElement === $('#find'), open: [...document.querySelectorAll('#main details[open]')].map(d => [d.parentElement.id, d.dataset.event]) };
  const list = all.filter(e => !e.removed).sort(byDate), off = all.filter(e => e.removed).sort(byDate);
  $('#main').innerHTML = `<div id="monthly"><div class="month"><button type="button" class="act" id="prev">‹ Prev</button><b>${month(`${view.month}-15`)}</b><button type="button" class="act" id="after">Next ›</button></div>
    <p class="legend">${COLORS.map(([c, name]) => `<span class="${c}">${name}</span>`).join('')}</p></div><div id="found"></div>
    <label class="field">Search the whole calendar<input type="search" id="find" autocomplete="off"></label><div id="hits"></div>
    ${me.manager ? '<button type="button" class="go space" id="upload">Upload a calendar</button><button type="button" class="plain" id="add">+ Add one event</button>' : ''}
    ${me.manager && off.length ? `<details><summary>Taken off (${off.length})</summary><div id="off"></div></details>` : ''}
    ${updated ? `<p class="muted">Last changed ${day(updated.at)} by ${esc(updated.by)}</p>` : ''}`;
  const card = e => `<details class="event ${color(e)}" data-event="${e.id}"${e.id === view.open ? ' open' : ''}><summary><span><b>${esc(e.name)}</b><small>${when(e)}${e.type ? ` · ${esc(e.type)}` : ''}</small>${now(e) && !e.removed ? '<em class="tag now">On now</em>' : ''}${e.staff ? '<small>Has a staff note</small>' : ''}</span></summary>
    ${e.notes ? `<h3>Details</h3><p>${esc(e.notes)}</p>` : ''}<h3>Staff notes</h3><div data-notes="${e.id}"><p class="${e.staff ? 'notes' : 'muted'}">${esc(e.staff || 'No notes yet.')}</p><button type="button" class="act" data-write="${e.id}">Edit notes</button></div>${me.manager ? `<button type="button" class="act" data-change="${e.id}">Change this event</button>` : ''}</details>`;
  const wire = box => {
    const of = id => all.find(e => e.id === Number(id));
    box.querySelectorAll('[data-change]').forEach(b => { b.onclick = () => edit(of(b.dataset.change), () => again()); });
    box.querySelectorAll('[data-write]').forEach(b => { b.onclick = () => {
      const e = of(b.dataset.write), place = b.parentElement;
      place.innerHTML = `<form><label class="field first"><textarea rows="4" maxlength="1000" aria-label="Staff notes">${esc(e.staff)}</textarea></label><div data-ask></div><div class="acts"><button class="act strong">Save</button><button type="button" class="act">Cancel</button></div></form>`;
      place.querySelector('textarea').focus();
      const redo = async () => { const y = scrollY; await again({ open: e.id }); scrollTo(0, y); };
      place.querySelector('[type=button]').onclick = redo;
      place.firstChild.onsubmit = async x => { x.preventDefault(); try { await saveEventNote(e.id, place.querySelector('textarea').value.trim(), e.staff ?? ''); redo(); } catch (err) { place.querySelector('[data-ask]').innerHTML = `<p class="note" role="alert">Not saved. ${esc(err.message)}</p>`; } };
    }; });
  };
  const fill = (box, l, none) => { box.innerHTML = l.map(card).join('') || none; wire(box); };
  const here = list.filter(e => e.start.slice(0, 7) <= view.month && e.end.slice(0, 7) >= view.month), later = list.find(e => e.start.slice(0, 7) > view.month);
  fill($('#found'), here, `<p class="muted">No events this month.</p>${later ? `<button type="button" class="plain" id="jump">Go to ${month(later.start)}</button>` : ''}`);
  if ($('#jump')) $('#jump').onclick = () => again({ month: later.start.slice(0, 7) });
  if ($('#off')) fill($('#off'), off, '');
  $('#prev').onclick = () => again({ month: step(view.month, -1), open: null }); $('#after').onclick = () => again({ month: step(view.month, 1), open: null });
  $('#find').oninput = () => {
    const words = $('#find').value.toLowerCase().split(/\s+/).filter(Boolean), hit = e => words.every(w => `${e.name} ${e.type} ${e.notes} ${e.staff ?? ''} ${month(e.start)}`.toLowerCase().includes(w));
    if (words.length) fill($('#hits'), list.filter(hit), '<p class="muted">Nothing found.</p>'); else $('#hits').innerHTML = '';
  };
  if (me.manager) { $('#upload').onclick = () => upload(() => again()); $('#add').onclick = () => edit({ type: 'Sales Event', from: null }, () => again()); }
  if (place) {   // the same search, open events and spot as before
    if (place.words) { $('#find').value = place.words; $('#find').oninput(); } if (place.inFind) $('#find').focus();
    document.querySelectorAll('#main details').forEach(d => { d.open = place.open.some(([box, id]) => box === d.parentElement.id && id === d.dataset.event); }); scrollTo(0, place.y);
  }
  keepFresh(() => events(back, view, text));
}

function edit(e, back) {
  const types = [...new Set([...TYPES, e.type].filter(Boolean))];
  start(e.id ? 'Change event' : 'Add event', `<form id="event"><label class="field">Event<input name="name" maxlength="120" required autocomplete="off" value="${esc(e.name)}"></label>
    <label class="field">First day<input type="date" name="start" required value="${esc(e.start)}"></label><label class="field">Last day <small>(empty for one day)</small><input type="date" name="end" value="${e.end === e.start ? '' : esc(e.end)}"></label>
    <label class="field">Type<select name="type">${types.map(t => `<option${t === e.type ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
    <label class="field">Details<textarea name="notes" rows="3" maxlength="1000">${esc(e.notes)}</textarea></label><div id="ask"></div><button class="go space">Save</button>
    ${e.id ? `<button type="button" class="plain" id="flip">${e.removed ? 'Put back on the calendar' : 'Take off the calendar'}</button>` : ''}</form>`, back);
  const save = async set => { try { await saveEvents([{ ...e, ...set }]); back(); } catch (x) { failed(x); } };
  $('#event').onsubmit = ev => {
    ev.preventDefault();
    const v = Object.fromEntries([...new FormData(ev.target)].map(([k, x]) => [k, x.trim()])); v.end ||= v.start;
    if (v.end < v.start) return failed({ message: 'The last day is before the first day.' });
    if (v.name) save(v);
  };
  if (e.id) $('#flip').onclick = () => save({ removed: !e.removed });
}

function upload(back) {
  start('Upload a calendar', `<p>Pick the calendar file. You see what would change before anything is saved.</p><label class="go file">Choose the file<input type="file" id="file" accept=".csv,text/csv,text/comma-separated-values,application/vnd.ms-excel"></label><div id="ask"></div>
    <details><summary>What kind of file?</summary><p>A CSV file with these columns on the first line: <b>Date, End Date, Event Name, Event Type, Notes</b>.</p><p>From Excel: File, Save As, and pick CSV. From Google Sheets: File, Download, Comma Separated Values.</p></details>`, back);
  $('#file').onchange = async ev => {
    const file = ev.target.files[0]; ev.target.value = ''; if (!file) return;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if ((bytes[0] === 0x50 && bytes[1] === 0x4b) || bytes[0] === 0xd0) throw new Error('This is an Excel file. In Excel, use File, Save As, and pick CSV. Then upload that one.');
      if (bytes[0] === 0x25 && bytes[1] === 0x50) throw new Error('This is a PDF, which is for printing. Please pick the CSV file of the calendar.');
      const read = readCalendar(decode(bytes));
      review(compareCalendar((await getEvents()).events, read.events), read, back);
    } catch (x) { failed(x, 'This file was not used'); }
  };
}

const WORDS = { name: 'Name', start: 'First day', end: 'Last day', type: 'Type', notes: 'Details' };
function review(c, { events: rows, problems }, back) {
  if (problems.length) c.gone = [];   // an unreadable line could be the very event that looks missing
  const say = (k, v) => esc(k === 'start' || k === 'end' ? day(at12(v)) : v || 'empty');
  const tick = (group, n, x, title, more) => `<label class="check pick"><input type="checkbox" data-group="${group}" data-n="${n}"${x.tick ? ' checked' : ''}><span>${esc(title)}<small>${more}</small></span></label>`;
  const section = (group, title, about, line) => (c[group].length ? `<details${group === 'added' && c.added.length > 12 ? '' : ' open'}><summary>${title} (${c[group].length})</summary><p class="muted">${about}</p>${c[group].map((x, n) => tick(group, n, x, ...line(x))).join('')}</details>` : '');
  const nothing = !c.added.length && !c.changed.length && !c.gone.length;
  start('Check the changes', `<p>This file has ${rows.length} events ${rows.length ? `from ${month(rows.map(r => r.start).sort()[0])} to ${month(rows.map(r => r.end).sort().at(-1))}` : ''}. Nothing is saved yet.</p>
    ${problems.length ? `<div class="note" role="alert"><b>${problems.length === 1 ? 'This line' : 'These lines'} can't be read and will be left out:</b><br>${problems.slice(0, 20).map(esc).join('<br>')}${problems.length > 20 ? `<br>and ${problems.length - 20} more` : ''}</div>` : ''}
    ${section('changed', 'Changed', 'Ticked ones take the new information from the file.', x => [x.event.name, `${x.differs.map(k => `${WORDS[k]}: ${say(k, x.event[k])} → <b>${say(k, x.row[k])}</b>`).join('<br>')}${x.event.removed ? '<br><em class="tag bad">You took this off the calendar</em>' : x.mine ? '<br><em class="tag bad">You changed this in the app</em>' : ''}`])}
    ${section('added', 'New', 'Ticked ones are added.', x => [x.row.name, `${when(x.row)}${x.row.type ? ` · ${esc(x.row.type)}` : ''}`])}
    ${section('gone', 'In the app but not in this file', 'These stay unless you tick them. Ticked ones are taken off.', x => [x.event.name, `${when(x.event)}${x.event.from ? '' : ' · added in the app'}`])}
    ${c.kept.length ? `<p class="muted">${c.kept.length} you changed or took off in the app stay the way you have them.</p>` : ''}${c.same.length ? `<p class="muted">${c.same.length} are the same as now.</p>` : ''}
    <div id="ask"></div>${nothing ? '<p class="note good">Nothing to change. The calendar is up to date.</p>' : ''}<button type="button" class="go space" id="save">${nothing ? 'Done' : 'Save these changes'}</button>`, back);
  document.querySelectorAll('[data-group]').forEach(b => { b.onchange = () => { c[b.dataset.group][b.dataset.n].tick = b.checked; }; });
  $('#save').onclick = async () => { const go = $('#save'); go.disabled = true; try { if (rows.length) await saveEvents(applyCalendar(c)); back(); } catch (x) { go.disabled = false; failed(x); } };
}
