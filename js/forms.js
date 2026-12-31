// Print a form: the forms that came with the app, and the PDFs managers and admins put in.
import { $, esc, start, screenNo, day, dayOf, today, full } from './ui.js?v=58';
import { datedPdf } from './dated-pdf.js?v=58';
import { me, getForms, saveForm, getFormFile } from './data.js?v=58';
const PRACTICE = window.OPS_CONFIG.practice;
export const SHEET = '<span class="ic" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M7 3h13l5 5v21H7z"/><path d="M20 3v5h5M11 14h10M11 19h10M11 24h6"/></svg></span>';

// The list, the names and the pages come from the forms' own page, fetched fresh each time, so a new form shows up by itself
async function fresh(url) {
  const r = await fetch(`${url}${url.includes('?') ? '&' : '?'}t=${Date.now()}`, { cache: 'no-store' }).catch(() => null);
  if (!r?.ok) throw new Error('This could not be loaded. Check your signal and try again.');
  return r;
}
async function formsFrom({ base, page, only, locked }) {
  const doc = new DOMParser().parseFromString(await (await fresh(base + page)).text(), 'text/html');
  const found = [...doc.querySelectorAll('.sheet')].map(s => {
    const [id, version] = s.dataset.id.split(' ');
    return { name: s.dataset.name, about: s.dataset.about, file: id.toLowerCase(), version: version.replace('v', ''), base, page, locked, active: true, spots: s.dataset.dated?.split(' ').map(Number) };
  }).filter(f => !only || only.includes(f.file));
  if (!found.length) throw new Error('No forms found.');
  return found;
}
// The forms above, plus what managers uploaded. An upload can take the place of a form that came with the app (replaces), or be a new one.
async function allForms() {
  const places = await Promise.allSettled(window.OPS_CONFIG.forms.map(formsFrom)), found = places.flatMap(p => p.value ?? []), saved = PRACTICE ? await getForms() : [];
  const own = r => ({ rec: r, name: r.name, about: r.about, active: r.active, use: r.use, ...(r.use ? { version: r.use } : {}) });
  const list = [...found.map(f => { const r = !f.locked && saved.find(x => x.replaces === f.file); return r ? { ...f, original: f.version, ...own(r) } : f; }),
    ...saved.filter(r => r.use && !found.some(f => !f.locked && f.file === r.replaces)).map(r => ({ file: r.replaces, ...own(r) }))];
  return { list, missing: places.some(p => p.status === 'rejected') };
}
export async function formList(back) {
  const at = start('Print a form', '<p class="muted">Loading…</p>', back), again = () => formList(back);
  const { list, missing } = await allForms(), all = list.filter(f => f.active);
  if (at !== screenNo) return;
  $('#main').innerHTML = `${all.length ? '<p class="muted">Pick a form to see it and print it.</p>' : ''}<div class="rows">${all.map((f, i) =>
    `<button type="button" data-form="${i}">${SHEET}<span><b>${esc(f.name)}</b><small>${esc(f.about)}</small></span></button>`).join('')}</div>
    ${missing ? `<p class="note" role="alert">${all.length ? 'Some forms' : 'The forms'} could not be loaded. Check your signal and try again.</p><button type="button" class="go" id="retry">Try again</button>` : ''}${PRACTICE && me.manager ? '<button type="button" class="plain" id="manage">Add or update a form</button>' : ''}`;
  document.querySelectorAll('[data-form]').forEach(b => { const f = all[b.dataset.form]; b.onclick = () => (f.use ? pdfScreen(f, again) : formScreen(f, again)); });
  if (missing) $('#retry').onclick = again;
  if ($('#manage')) $('#manage').onclick = () => formSetup(again);
}

// iPhones shrink or split a printed web page, so there the button hands over a PDF, and Print is in Apple's list
const isApple = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
// Sheets with the date already on them (owner, 2026-12-31): one per day, for a month or any days
const MOST = 62, monthName = d => new Date(`${d}T12:00`).toLocaleDateString('en-US', { month: 'long' });
const daysFrom = (a, b) => { const list = []; for (const d = new Date(`${a}T12:00`); dayOf(d) <= b && list.length <= MOST; d.setDate(d.getDate() + 1)) list.push(dayOf(d)); return list; };
function datePicker(chosen) {
  const now = today(), [y, m] = now.split('-').map(Number), last = dayOf(new Date(y, m, 0, 12)), next = dayOf(new Date(y, m, 1, 12)), nextLast = dayOf(new Date(y, m + 1, 0, 12));
  const ways = [['No dates', () => []], [now === last ? 'Today' : now.endsWith('-01') ? `All of ${monthName(now)}` : `Rest of ${monthName(now)}`, () => daysFrom(now, last)], [`All of ${monthName(next)}`, () => daysFrom(next, nextLast)], ['Pick days', null]];
  $('#dates').innerHTML = `<h2 class="first">Dates on the sheets</h2><div class="acts two">${ways.map(([word], i) => `<button type="button" class="act" data-way="${i}">${word}</button>`).join('')}</div>
    <div id="range" hidden><label class="field">First day<input type="date" id="from" value="${now}"></label><label class="field">Last day<input type="date" id="to" value="${now}"></label></div><div id="count" role="status"></div>`;
  const pick = i => {
    document.querySelectorAll('[data-way]').forEach((b, n) => { b.classList.toggle('strong', n === i); b.setAttribute('aria-pressed', n === i); }); $('#range').hidden = i !== 3;
    const a = $('#from').value, b = $('#to').value, days = ways[i][1]?.() ?? (a && b ? daysFrom(a, b) : []);
    const wrong = i !== 3 ? '' : !a || !b ? 'Pick both days.' : b < a ? 'The last day is before the first day.' : days.length > MOST ? `That is more than ${MOST} sheets. Please pick fewer days.` : '';
    $('#count').innerHTML = wrong ? `<p class="note">${wrong}</p>` : days.length ? `<p class="note good">${days.length === 1 ? `1 sheet: ${full(days[0])}` : `${days.length} sheets, one a day: ${full(days[0])} to ${full(days.at(-1))}. Leave copies at 1.`}</p>` : '<p class="muted">One blank sheet, to write the date on by hand.</p>';
    chosen(wrong ? null : days);
  };
  document.querySelectorAll('[data-way]').forEach((b, i) => { b.onclick = () => pick(i); }); $('#from').onchange = $('#to').onchange = () => pick(3); pick(0);
}
async function formScreen(f, back) {
  const at = start(f.name, `<div id="dates"></div><button type="button" class="go" id="print" disabled>Loading…</button><p class="muted" id="how"></p><div id="problem"></div>
    <div class="preview"><iframe title="${esc(f.name)}" tabindex="-1"></iframe></div><p class="muted">Version ${esc(f.version)}. Print the whole page, without cutting off the edges.</p>`, back);
  const frame = $('.preview iframe'), go = $('#print');
  const fit = () => { if (frame.isConnected) frame.style.transform = `scale(${frame.parentNode.clientWidth / 816})`; else removeEventListener('resize', fit); };
  addEventListener('resize', fit); fit();
  const problem = e => { $('#problem').innerHTML = `<p class="note" role="alert">${esc(e.message)}</p>`; };
  const ready = (how, work) => { go.disabled = false; go.textContent = 'Print'; $('#how').textContent = how; go.onclick = work; };
  try {
    const shown = new Promise(done => { frame.onload = done; });
    frame.src = `${f.base}${f.page}?only=${f.file}&t=${Date.now()}`;
    const fill = days => { frame.contentWindow.fillDates?.(days); }, dates = done => { if (f.spots) datePicker(days => { go.disabled = !days; if (days) done(days); }); };
    if (isApple() && navigator.canShare) {
      const plain = new Uint8Array(await (await fresh(`${f.base}${f.file}.pdf`)).arrayBuffer()), named = (data, more = '') => new File([data], `${f.name}${more}.pdf`, { type: 'application/pdf' });
      let pdf = named(plain);
      if (at !== screenNo) return;
      if (navigator.canShare({ files: [pdf] })) {
        await shown; if (at !== screenNo) return;
        ready('Tap Print here, then slide up and tap Print in the list. Pick your printer and how many copies.', async () => {
          try { await navigator.share({ files: [pdf] }); } catch (e) { if (e.name !== 'AbortError') problem(new Error('The print list did not open. Please try again.')); }
        });
        return dates(days => { pdf = days.length ? named(datedPdf(plain, f.spots, days), ` ${days[0]}${days.length > 1 ? ` to ${days.at(-1)}` : ''}`) : named(plain); fill(days); });   // made before the tap: an iPhone only opens its list right after one
      }
    }
    await shown;
    if (at !== screenNo) return;
    if (!frame.contentDocument?.querySelector('.sheet')) throw new Error('This form could not be loaded. Check your signal and try again.');
    ready('Pick your printer and how many copies. Leave the size at 100%.', () => { frame.contentWindow.focus(); frame.contentWindow.print(); });
    dates(fill);
  } catch (e) { if (at === screenNo) { problem(e); go.disabled = false; go.textContent = 'Try again'; go.onclick = () => formScreen(f, back); } }
}

// An uploaded PDF. Computers show and print it here. Phones can't show a PDF inside a page, so there it is handed to the phone, which has Print in its list.
let shownUrl;
const link = file => { if (shownUrl) URL.revokeObjectURL(shownUrl); return (shownUrl = URL.createObjectURL(file)); };
const isPhone = () => isApple() || /Android/.test(navigator.userAgent);
async function pdfScreen(f, back) {
  const at = start(f.name, '<p class="muted">Loading…</p>', back);
  try {
    const file = new File([await getFormFile(f.rec.id, f.use)], `${f.name}.pdf`, { type: 'application/pdf' });
    if (at !== screenNo) return;
    const url = link(file), share = isPhone() && navigator.canShare?.({ files: [file] });
    $('#main').innerHTML = `${share || !isPhone() ? '<button type="button" class="go" id="print">Print</button>' : ''}<p class="muted">${share ? 'Tap Print here, then find Print in the list. Pick your printer and how many copies.' : isPhone() ? 'Open the form, then use Print in your phone\'s menu.' : 'Pick your printer and how many copies. Leave the size at 100%.'}</p><div id="problem"></div>
      ${isPhone() ? `<a class="plain linked" href="${url}" target="_blank">Open the form</a>` : `<iframe class="pdf" title="${esc(f.name)}" src="${url}#toolbar=0&view=FitH"></iframe>`}<p class="muted">Version ${f.use}. Print the whole page, without cutting off the edges.</p>`;
    const problem = t => { $('#problem').innerHTML = `<p class="note" role="alert">${t}</p>`; };
    if ($('#print')) $('#print').onclick = async () => {
      if (!share) { const w = $('.pdf').contentWindow; w.focus(); w.print(); return; }
      try { await navigator.share({ files: [file] }); } catch (e) { if (e.name !== 'AbortError') problem('The print list did not open. Use Open the form instead.'); }
    };
  } catch (e) { if (at === screenNo) $('#main').innerHTML = `<p class="note" role="alert">This form could not be loaded. ${esc(e.message)}</p>`; }
}

// Managers and admins: add a form, put in a newer one, go back to an earlier one, or hide it
export async function formSetup(back, said = '') {
  const again = t => formSetup(back, t), at = start('Forms', '<p class="muted">Loading…</p>', back);
  const { list, missing } = await allForms();
  if (at !== screenNo) return;
  const row = (f, i) => (f.locked ? '' : `<button type="button" data-form="${i}">${SHEET}<span><b>${esc(f.name)}</b><small>${esc(f.about)}</small><small>Version ${esc(f.version)}${f.use ? `, by ${esc(f.rec.versions.find(v => v.v === f.use).by)}` : ''}</small></span></button>`);
  const rows = on => list.map((f, i) => (f.active === on ? row(f, i) : '')).join(''), hidden = rows(false);
  $('#main').innerHTML = `${said ? `<p class="note good" role="status">${esc(said)}</p>` : ''}<button type="button" class="go" id="add">+ Add a form</button><p class="muted">Tap a form to put in a newer one.</p>
    ${missing ? '<p class="note" role="alert">Some forms could not be loaded. Check your signal and try again.</p>' : ''}<div class="rows">${rows(true)}</div>${hidden ? `<details><summary>Hidden forms</summary><div class="rows">${hidden}</div></details>` : ''}
    ${list.filter(f => f.locked).map(f => `<p class="muted"><b>${esc(f.name)}</b> comes from Backstock Manager, which reads photos of that exact page. It is changed there.</p>`).join('')}`;
  $('#add').onclick = () => editForm(null, list, again);
  document.querySelectorAll('[data-form]').forEach(b => { b.onclick = () => editForm(list[b.dataset.form], list, again); });
}
function editForm(f, list, again) {
  const rec = f?.rec, history = [...(rec?.versions ?? [])].reverse(); let file = null;
  start(f ? 'Update form' : 'Add a form', `<form id="form">${f?.file === 'time' ? '<p class="note ask">Payroll reads scans of this sheet. Keep the sign-in, break and sign-out columns the same. Dates can only be printed on the sheet that came with the app, not on a new PDF.</p>' : ''}
    <label class="field first">Name<input name="name" maxlength="60" required autocomplete="off" value="${esc(f?.name)}"></label><label class="field">What it is for <small>(optional)</small><input name="about" maxlength="80" autocomplete="off" value="${esc(f?.about)}"></label>
    <label class="plain file space">${f ? 'Choose the new PDF' : 'Choose the PDF'}<input type="file" id="pdf" accept="application/pdf,.pdf"></label><p class="muted" id="picked">${f ? 'Leave this alone to keep the form that is there now.' : 'In Word or Excel, use File, Save As, and pick PDF.'}</p>
    <div id="ask"></div><button class="go">Save</button></form>
    ${f ? `<button type="button" class="plain" id="flip">${f.active ? 'Hide this form' : 'Show this form again'}</button>` : ''}
    ${history.length + (f?.original ? 1 : 0) > 1 ? `<h2>All versions</h2>${[...history.map(v => ({ v: v.v, text: `By ${v.by}, ${day(v.at)}` })), ...(f.original ? [{ v: 0, name: f.original, text: 'Came with the app' }] : [])].map(v => `<article class="person"><h3>Version ${v.name ?? v.v}</h3><p class="muted">${esc(v.text)}</p>${v.v === rec.use ? '<em class="tag now">In use now</em>' : `<div class="acts"><button type="button" class="act" data-use="${v.v}">Use this one</button></div>`}</article>`).join('')}` : ''}`, () => again());
  const say = t => { $('#ask').innerHTML = `<p class="note" role="alert">${esc(t)}</p>`; };
  const base = rec ?? { replaces: f?.file ?? null, first: Number(f?.version ?? 0), use: 0, active: true, versions: [], name: f?.name, about: f?.about };
  const save = async (set, pdf, done) => { const go = $('#form .go'); if (go.disabled) return; go.disabled = true; try { await saveForm({ ...base, ...set }, pdf); again(done); } catch (e) { go.disabled = false; say(`Not saved. ${e.message}`); } };
  $('#pdf').onchange = async e => {
    const picked = e.target.files[0]; e.target.value = ''; if (!picked) return;
    $('#ask').innerHTML = '';
    if (picked.size > 10e6) return say('This file is too big. Please pick a PDF under 10 MB.');
    if (!new TextDecoder('latin1').decode(await picked.slice(0, 1024).arrayBuffer()).includes('%PDF-')) return say('This is not a PDF. In Word or Excel, use File, Save As, and pick PDF.');
    file = picked;
    $('#picked').innerHTML = `Picked: <b>${esc(picked.name)}</b>. <a href="${link(picked)}" target="_blank">Look at it first</a>`;
  };
  $('#form').onsubmit = e => {
    e.preventDefault();
    const v = new FormData(e.target), name = v.get('name').trim();
    if (!name) return say('Please give the form a name.');
    if (list.some(x => x !== f && x.name.toLowerCase() === name.toLowerCase())) return say('There is already a form with this name. Tap that one to update it.');
    if (!f && !file) return say('Please choose the PDF first.');
    save({ name, about: v.get('about').trim() }, file, f ? `Saved: ${name}.` : `Added: ${name}. It is under Print a form.`);
  };
  if (f) $('#flip').onclick = () => save({ active: !f.active }, null, f.active ? 'Hidden. Staff no longer see it.' : 'Staff see it again.');
  document.querySelectorAll('[data-use]').forEach(b => { b.onclick = () => save({ use: Number(b.dataset.use) }, null, 'Changed. Staff now get that version.'); });
}
