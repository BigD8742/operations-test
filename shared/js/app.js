// SE Operations app: Home, Setup, the cash count and signing in. The other screens have their own files.
import { $, esc, start, keepFresh, screenNo, goDown, savedNote, unsavedNote } from './ui.js?v=73';
import { requests, openRequests } from './requests.js?v=73';
import { showUpkeep } from './upkeep.js?v=73';
import { leases, showLeases } from './leases.js?v=73';
import { closings, lastClosing, standards } from './close.js?v=73';
import { board, showNotices } from './notices.js?v=73';
import { itemList } from './supplies.js?v=73';
import { events, nextEvent } from './events.js?v=73';
import { SHEET, formList, formSetup } from './forms.js?v=73';
import { contacts, emergency } from './contacts.js?v=73';
import { MONEY, cents, clean, estimate, compare, dollars, totalOf, whole } from './cash.js?v=73';
import { signInForm } from './signin.js?v=73';
import { levels } from './levels.js?v=73';
import { backups, backupDue } from './backup.js?v=73';
import { PRACTICE, place, session, me, getCash, saveCount, saveTargets, markBankRun, clearCount } from './data.js?v=73';
const CASH = '<span class="ic gold" aria-hidden="true"><svg viewBox="0 0 32 32"><rect x="3" y="8" width="26" height="16" rx="2"/><circle cx="16" cy="16" r="4"/><path d="M7.500 16h.01M24.500 16h.01"/></svg></span>';
const PHONE = '<span class="ic coral" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M9 4l5 7-3 3c1.500 3 4 5.500 7 7l3-3 7 5c-1 4-4 5-6 5C12 28 4 20 4 10c0-2 1-5 5-6z"/></svg></span>';
const TOOL = '<span class="ic plum" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M20 5a7 7 0 0 0-8 9L4 22a4 4 0 0 0 6 6l8-8a7 7 0 0 0 9-8l-4 4-5-1-1-5z"/></svg></span>';
const DATES = '<span class="ic blue" aria-hidden="true"><svg viewBox="0 0 32 32"><rect x="4" y="6" width="24" height="22" rx="2"/><path d="M4 13h24M11 3v6M21 3v6"/></svg></span>';
const PIN = '<span class="ic red" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M11 4h10l-1 9 4 5H8l4-5zM16 18v10"/></svg></span>';
const GEAR = '<span class="ic grey" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M4 9h13M25 9h3M4 23h3M15 23h13"/><circle cx="21" cy="9" r="4"/><circle cx="11" cy="23" r="4"/></svg></span>';

function home() {
  start('SE Operations', `<img class="logo" src="logo.png" alt="Style Encore"><div id="backupdue"></div><div id="notices"></div><div id="upkeep"></div><div id="leases"></div><div id="bank"></div><div class="rows">
    <button type="button" id="cash">${CASH}<span><b>Cash count</b><small id="counted">Count the safe, plan the bank trip</small></span></button>
${me.admin ? `      <button type="button" id="closing">${CASH}<span><b>Closings</b><small id="closed">Saved on the store laptop</small></span></button>` : ''}
      <button type="button" id="requests">${TOOL}<span><b>Requests</b><small id="waiting">Supplies, maintenance, upkeep</small></span></button>
      <button type="button" id="events">${DATES}<span><b>Events</b><small id="next">Sales, clearance and buy drives</small></span></button>
      <button type="button" id="board">${PIN}<span><b>Notice board</b><small>Post or read notices</small></span></button>
      <button type="button" id="contacts">${PHONE}<span><b>Contacts</b><small>Emergency, owners, repairs, suppliers</small></span></button>
    <button type="button" id="forms">${SHEET}<span><b>Print a form</b><small>Blank store forms, always the newest</small></span></button>
    ${me.manager ? `<button type="button" id="setup">${GEAR}<span><b>Setup</b><small>${me.admin ? 'Supplies, people, calendar, forms, targets' : 'Supplies, people, calendar and forms'}</small></span></button>` : ''}</div>
    <fieldset class="kinds look"><legend>Light or dark, on this phone</legend>${[['phone', 'Automatic'], ['light', 'Light'], ['dark', 'Dark']].map(([k, t]) => `<label><input type="radio" name="look" value="${k}"${LOOK.get() === k ? ' checked' : ''}><span>${t}</span></label>`).join('')}</fieldset>
    ${PRACTICE ? '' : `<p class="muted who">Signed in as ${esc(me.name)} <button type="button" id="out">Sign out</button></p>`}`);
  const box = $('#bank'), small = $('#counted'), closed = $('#closed'), waiting = $('#waiting'), next = $('#next');
  const look = () => Promise.all([bankCard(box, small), closed && lastClosing().then(t => { if (t) closed.textContent = t; }), !PRACTICE && me.admin && backupDue($('#backupdue'), home),
    showNotices($('#notices')), showUpkeep($('#upkeep'), () => requests(home, 'upkeep')), showLeases($('#leases'), () => leases(home)),
    openRequests().then(l => { waiting.textContent = `Supplies, maintenance, upkeep${l.length ? ` · ${l.length} waiting` : ''}`; }), nextEvent().then(t => { if (t) next.textContent = t; })]);
  look(); keepFresh(look); $('#cash').onclick = () => cashHome(); if (closed) $('#closing').onclick = () => closings(home);
  if (!PRACTICE) $('#out').onclick = async () => { draft.set(null); await session.signOut(); signIn(); };
  $('#requests').onclick = () => requests(home); $('#events').onclick = () => events(home); $('#board').onclick = () => board(home); $('#contacts').onclick = () => contacts(home);
  $('#forms').onclick = () => formList(home); document.querySelectorAll('[name=look]').forEach(r => { r.onchange = () => LOOK.set(r.value); });
  if ($('#setup')) $('#setup').onclick = setup;
}

// Everything that can be set (managers: the supply list, the calendar and the forms), in one place, like the old app's Setup tab. Each is also where it is used.
function setup() {
  // [name, about, open, managers too]
  const all = [['Supply items and stores', 'What staff can pick, details, where to buy', () => itemList(setup), true], ['Contacts and employees', 'Owners, repairs, suppliers, staff', () => contacts(setup), true],
    ['Event calendar', 'Upload the year, add or change events', () => events(setup), true], ['Forms', 'Add a form or put in a newer one', () => formSetup(setup), true], ['Lease details', 'Renewal dates and terms, admins only', () => leases(setup)],
    ...(PRACTICE ? [] : [['Managers and laptops', 'Who is a manager, which laptops can close', () => levels(setup)], ['Backups', 'Save a copy of everything, or put one back', () => backups(setup)]]),
    ['Register standards', 'How many of each bill every register holds', () => standards(setup)], ['Safe cash targets', 'How many of each bill the safe should hold', () => targetForm(setup, total => savedNote(`The safe should hold ${total}.`))]].filter(x => me.admin || x[3]);
  start('Setup', `<p class="muted">${me.admin ? 'Managers see only the supply list, contacts, the calendar and the forms here.' : 'Changes show up for everyone.'}</p><div class="rows">${all.map(([name, about], i) => `<button type="button" data-set="${i}"><span><b>${name}</b><small>${about}</small></span></button>`).join('')}</div>`, home);
  document.querySelectorAll('[data-set]').forEach(b => { b.onclick = all[b.dataset.set][2]; });
}

// ---- Cash ----
const when = at => new Date(at).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const summary = c => { const r = compare(c.counts, c.targets); return `${dollars(r.total)} · ${r.deposit.length || r.withdraw.length ? `deposit ${dollars(r.depositTotal)}, withdraw ${dollars(r.withdrawTotal)}` : 'on target'}`; };
const age = at => { const mid = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()), n = Math.round((mid(new Date()) - mid(new Date(at))) / 864e5); return n <= 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`; };
const isToday = at => new Date(at).toDateString() === new Date().toDateString();
// For the owner's afternoon bank run: the morning count is the first thing on Home, with a warning when it is an old one
// Staff see on the Cash button whether today's count is still to do, because it is sometimes forgotten
async function bankCard(box, small) {
  const c = (await getCash()).counts[0];
  if (!box.isConnected || !c) return;
  if (c.cleared) { small.innerHTML = `<em class="tag bad">Not counted yet</em><br>The last count was cleared by ${esc(c.cleared.by)}`; return; }
  if (c.done === false) small.innerHTML = `<em class="tag bad">Count not finished</em><br>On the store laptop, ${esc(when(c.at))}`;
  else small.innerHTML = isToday(c.at) ? `Counted today by ${esc(c.by)}` : `<em class="tag bad">Not counted yet today</em><br>Last: ${age(c.at)}, ${esc(c.by)}`;
  if (!me.admin) return;
  const r = compare(c.counts, c.targets), trip = r.deposit.length || r.withdraw.length;
  box.innerHTML = `<button type="button" class="bankcard"><b>Counted ${age(c.at)}</b><small>${esc(when(c.at))}<br>${c.done === false ? '<em class="tag bad">Not finished</em>' : `By ${esc(c.by)}`}</small>${c.notes ? `<small class="notes">Note: ${esc(c.notes)}</small>` : ''}
    ${c.bank ? '<b>Bank run done</b>' : trip ? `<span><b>${dollars(r.depositTotal)}</b> to deposit</span><span><b>${dollars(r.withdrawTotal)}</b> to bring back</span>` : '<b>On target. No bank run needed</b>'}
    ${isToday(c.at) ? '' : '<em class="tag bad">Not counted yet today. Tap to estimate</em>'}</button>`;
  box.firstChild.onclick = () => cashHome('', true);
}
const countButton = (c, i) => `<button type="button" data-count="${i}">${CASH}<span><b>${esc(when(c.at))}</b><small>${esc(c.by || 'No name')}${c.done === false ? ' · not finished' : ''}${c.bank ? ' · bank run done' : ''}${c.cleared ? ' · cleared' : ''}<br>${summary(c)}</small></span></button>`;
const openCounts = (list, back) => document.querySelectorAll('[data-count]').forEach(b => { b.onclick = () => cashResult(list[b.dataset.count], back); });
const DRAFT = place('ops_cash_draft');
const draft = {
  get: () => { try { return JSON.parse(localStorage.getItem(DRAFT)); } catch { return null; } },
  set: d => { try { d ? localStorage.setItem(DRAFT, JSON.stringify(d)) : localStorage.removeItem(DRAFT); } catch { /* private mode */ } }
};

// One screen, like the old app: count at the top, the latest count against the targets right below
async function cashHome(said = '', show = !!said) {
  const at = start('Cash count', '<p class="muted">Loading…</p>', home);
  const { counts } = await getCash();
  if (at !== screenNo) return;
  const cleared = counts[0]?.cleared, last = cleared ? null : counts[0], older = cleared ? counts : counts.slice(1), d = draft.get() ?? { boxes: {}, notes: '' }, again = () => cashHome('', true);
  $('#main').innerHTML = `<form id="count" class="noprint">${boxes(d.boxes, false)}
      <details id="coins"${MONEY.some(m => m.roll && d.boxes[m.key]) ? ' open' : ''}><summary>Count coin rolls too</summary><p class="muted">Only when you count them. Empty means not counted, 0 means none.</p>${boxes(d.boxes, true)}</details>
      <label class="field">Notes <small>(optional)</small><textarea id="notes" rows="2" maxlength="500">${esc(d.notes)}</textarea></label>
      <p class="muted">Counted by ${esc(me.name)}</p><div id="ask"></div>
      <div class="savebar"><div>Total <b id="total"></b></div><button class="go" id="save">Save count</button></div></form>
    <section id="latest">${said ? `<p class="note good noprint" role="status">${esc(said)}</p>` : ''}<h2 class="noprint">Latest count</h2>
      <div class="acts tight noprint"><button type="button" class="act" id="refresh">Refresh</button>${last ? '<button type="button" class="act" id="clear">Clear</button>' : ''}${me.admin ? '<button type="button" class="act" id="targets">Targets</button>' : ''}</div>
      ${last ? result(last) : cleared ? `<p class="muted">The latest count was cleared by ${esc(cleared.by)}. It is still under Earlier counts.</p><button type="button" class="plain" id="unclear">Put it back</button>` : '<p class="muted">No counts yet. After saving, the count shows here next to the targets.</p>'}</section>
    ${older.length ? `<details class="noprint"><summary>Earlier counts (${Math.min(older.length, 30)})</summary><div class="rows">${older.slice(0, 30).map(c => countButton(c, counts.indexOf(c))).join('')}</div></details>` : ''}`;
  wireCount(); openCounts(counts, again);
  if (last) wireResult(last, again);
  if (me.admin) $('#targets').onclick = () => targetForm();
  $('#refresh').onclick = () => cashHome('Up to date.');
  if (last) $('#clear').onclick = async () => { await clearCount(last.id, true); again(); };
  if (cleared) $('#unclear').onclick = async () => { await clearCount(counts[0].id, false); again(); };
  if (show) $('#latest').scrollIntoView();
}

// The boxes for counting and for targets are the same
const boxes = (values, roll) => `<h2 class="first">${roll ? 'Coin rolls' : 'Bills'}</h2><p class="muted">${roll ? 'How many full rolls' : 'How many of each, not the dollar amount'}</p><div class="boxes">${MONEY.filter(m => m.roll === roll).map(m =>
  `<label><span><b>${m.name}</b><small data-worth="${m.key}">${dollars(m.cents)} each</small></span><input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" placeholder="0" data-money="${m.key}" value="${esc(values[m.key] ?? '')}"></label>`).join('')}</div>`;
const readBoxes = () => Object.fromEntries([...document.querySelectorAll('[data-money]')].map(i => [i.dataset.money, i.value]));
function wireBoxes(changed) {
  const inputs = [...document.querySelectorAll('[data-money]')];
  const show = () => {
    const v = readBoxes();
    MONEY.forEach(m => { $(`[data-worth="${m.key}"]`).textContent = v[m.key] ? `${dollars(whole(v[m.key]) * m.cents)}` : `${dollars(m.cents)} each`; });
    $('#total').textContent = dollars(totalOf(v)); changed?.(v);
  };
  inputs.forEach(i => { i.oninput = () => { i.value = i.value.replace(/\D/g, ''); show(); }; }); goDown(inputs, $('#save'));
  show();
}

function wireCount() {
  const keep = v => { const notes = $('#notes').value; draft.set(notes || Object.values(v).some(Boolean) ? { boxes: v, notes } : null); };
  wireBoxes(v => { $('#ask').innerHTML = ''; keep(v); });
  $('#notes').oninput = () => keep(readBoxes());
  let saving = false;
  const save = async () => {
    if (saving) return; saving = true; $('#save').disabled = true;
    try { await saveCount({ counts: clean(readBoxes()), notes: $('#notes').value.trim() }); draft.set(null); cashHome('Count saved.'); }
    catch (e) { if (e.signedOut) return signIn(`${e.message} Your count is kept on this phone.`); saving = false; $('#save').disabled = false; $('#ask').innerHTML = `<p class="note" role="alert">The count was not saved. ${esc(e.message)}</p>`; }
  };
  $('#count').onsubmit = e => {
    e.preventDefault();
    const v = readBoxes();
    if (MONEY.some(m => !m.roll && v[m.key])) return save();
    $('#ask').innerHTML = `<div class="note ask" role="alert">No bills are filled in. Is the safe really empty?
      <div><button type="button" class="go" id="yes">Yes, save</button><button type="button" class="plain" id="no">Go back</button></div></div>`;
    $('#ask').scrollIntoView({ block: 'center' });
    $('#yes').onclick = save;
    $('#no').onclick = () => { $('#ask').innerHTML = ''; $('[data-money]').focus(); };
  };
}

// Ticks for at the bank stay on this phone only
const TICKS = place('ops_bank_ticks');
const ticks = id => { try { const t = JSON.parse(localStorage.getItem(TICKS)); return t?.id === id ? t.on : []; } catch { return []; } };
const moneyList = (list, total, word, on) => list.length ? `<table class="money"><tbody>${list.map(l => `<tr><td><label><input type="checkbox" class="noprint" data-tick="${l.key}"${on.includes(l.key) ? ' checked' : ''}>${l.name}</label></td><td>${Math.abs(l.diff)}</td><td>${dollars(l.value)}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="2">Total to ${word}</td><td>${dollars(total)}</td></tr></tfoot></table>` : `<p>Nothing to ${word}.</p>`;
// What the owner types stays on this phone, with the count it belongs to
const GUESS = place('ops_estimate');
const guess = id => { try { const g = JSON.parse(localStorage.getItem(GUESS)); return g?.id === id ? g : {}; } catch { return {}; } };
const estimateBox = c => `<details id="guess" class="noprint"${!isToday(c.at) || guess(c.id).buys || guess(c.id).extra ? ' open' : ''}><summary>Estimate the cash needed</summary><p class="muted">Buys are paid from the POS stations, and the safe refills them. This is the safe after every station is filled back up.</p><div id="guessin"></div></details>`;
function wireEstimate(c) {
  const box = $('#guessin'), g = guess(c.id);
  box.innerHTML = `${c.bank ? '<p class="muted">Starts from the target, because the bank run was done.</p>' : ''}
    ${[['buys', 'Cash paid for buys since this count'], ['sales', 'Cash taken in since then', 'if you know it'], ['extra', 'Extra for a big buy', 'on top of the target']].map(([k, label, hint]) =>
      `<label class="field">${label}${hint ? ` <small>${hint}</small>` : ''}<input type="text" inputmode="decimal" maxlength="10" autocomplete="off" placeholder="$0" data-guess="${k}" value="${esc(g[k])}"></label>`).join('')}
    <p class="big" id="guessed" role="status"></p>`;
  const inputs = [...box.querySelectorAll('[data-guess]')];
  const show = () => {
    const typed = Object.fromEntries(inputs.map(i => [i.dataset.guess, i.value]));
    const e = estimate(c, { buys: cents(typed.buys), sales: cents(typed.sales), extra: cents(typed.extra) });
    try { localStorage.setItem(GUESS, JSON.stringify({ id: c.id, ...typed })); } catch { /* private mode */ }
    $('#guessed').innerHTML = `${e.now < 0 ? '<strong>The safe can\'t refill all the stations.</strong><br>' : `Left in the safe after refills <b>${dollars(e.now)}</b>`}${e.bring > 0 ? `Short by about <b>${dollars(e.bring)}</b>` : e.bring < 0 ? `Over by about <b>${dollars(-e.bring)}</b>` : 'Right on target'}<small>An estimate of the total only. It takes for granted that the stations were full when the safe was counted. The bills listed below are from the count, so count again to know which ones to get.</small>`;
  };
  inputs.forEach(i => { i.oninput = show; }); show();
}
// Counted, target and difference for every bill, then the bank trip. The same block under the count, from Home and for earlier counts.
const signed = (diff, value) => (diff ? `<span class="${diff > 0 ? 'over' : 'under'}">${diff > 0 ? '+' : '−'}${Math.abs(diff)}<small>${diff > 0 ? '+' : '−'}${dollars(value)}</small></span>` : '—');
function result(c) {
  const r = compare(c.counts, c.targets), on = ticks(c.id), net = r.total - r.targetTotal, left = MONEY.filter(m => !r.lines.some(l => l.key === m.key));
  return `<div id="paper"><h1 class="onlyprint">Style Encore: bank trip</h1><p><b>${esc(when(c.at))}</b><br>Counted by ${esc(c.by || 'no name typed')}</p>
    ${c.done === false ? '<p class="note">Not finished: typed on the store laptop and saved automatically. Some bills may be missing.</p>' : ''}
    ${isToday(c.at) ? '' : `<p class="note ask noprint">This count is not from today. It was ${age(c.at)}.</p>`}
    ${c.notes ? `<p class="note ask notes"><b>Note:</b> ${esc(c.notes)}</p>` : ''}
    <table class="money all"><thead><tr><th></th><th>Counted</th><th>Target</th><th>Difference</th></tr></thead><tbody>${r.lines.map(l =>
      `<tr><td>${l.name}</td><td>${l.count}<small>${dollars(l.count * l.cents)}</small></td><td>${l.target}<small>${dollars(l.target * l.cents)}</small></td><td>${signed(l.diff, l.value)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td>Total</td><td>${dollars(r.total)}</td><td>${dollars(r.targetTotal)}</td><td>${net ? `<span class="${net > 0 ? 'over' : 'under'}">${net > 0 ? '+' : '−'}${dollars(Math.abs(net))}</span>` : '—'}</td></tr></tfoot></table>
    ${left.length ? `<p class="muted">Not counted this time: ${left.map(m => m.name.toLowerCase()).join(', ')}.</p>` : ''}
    <h2>Deposit to the bank</h2>${moneyList(r.deposit, r.depositTotal, 'deposit', on)}
    <h2>Withdraw from the bank</h2>${moneyList(r.withdraw, r.withdrawTotal, 'withdraw', on)}</div>
    <div class="noprint">${c.bank ? `<p class="note good">Bank run done by ${esc(c.bank.by)}, ${esc(when(c.bank.at))}</p><button type="button" class="plain" id="run">Not done after all</button>`
      : r.deposit.length || r.withdraw.length ? '<button type="button" class="go" id="run">Bank run done</button>' : ''}<button type="button" class="plain" id="form">Generate bank form</button><div id="bankform" hidden><pre></pre><div class="acts"><button type="button" class="act strong" id="copy">Copy</button><button type="button" class="act" id="print">Print</button></div><p id="copied" class="muted" role="status"></p></div>
    ${me.admin ? estimateBox(c) : ''}</div>`;
}
function wireResult(c, again) {
  const r = compare(c.counts, c.targets);
  document.querySelectorAll('[data-tick]').forEach(b => { b.onchange = () => { try { localStorage.setItem(TICKS, JSON.stringify({ id: c.id, on: [...document.querySelectorAll('[data-tick]:checked')].map(x => x.dataset.tick) })); } catch { /* private mode */ } }; });
  if ($('#run')) $('#run').onclick = async () => { const y = scrollY, at = screenNo; const now = await markBankRun(c.id, !c.bank); if (at === screenNo) { await again(now); scrollTo(0, y); } };
  if ($('#guess')) wireEstimate(c);
  $('#print').onclick = () => print();
  const formText = () => {
    const part = (title, list, total) => [title, ...(list.length ? [...list.map(l => `${Math.abs(l.diff)} x ${l.name} = ${dollars(l.value)}`), `TOTAL ${title} ${dollars(total)}`] : ['Nothing']), ''];
    return ['Style Encore: bank trip', `${when(c.at)}, counted by ${c.by}`, `In the safe ${dollars(r.total)}, target ${dollars(r.targetTotal)}`, '', ...part('DEPOSIT', r.deposit, r.depositTotal), ...part('WITHDRAW', r.withdraw, r.withdrawTotal), ...(c.notes ? [`Notes: ${c.notes}`] : [])].join('\n').trim();
  };
  $('#form').onclick = () => { $('#bankform pre').textContent = formText(); $('#bankform').hidden = false; $('#bankform').scrollIntoView({ block: 'center' }); };
  $('#copy').onclick = async () => {
    try { await navigator.clipboard.writeText(formText()); $('#copied').textContent = 'Copied. Paste it in a message or email.'; } catch { $('#copied').textContent = 'This phone did not allow copying. Use Print instead.'; }
  };
}
function cashResult(c, back) { start('Cash result', result(c), back); wireResult(c, now => cashResult(now, back)); }

async function targetForm(back = () => cashHome('', true), done = () => cashHome('Targets saved.')) {
  const at = start('Safe cash targets', '<p class="muted">Loading…</p>', back);
  const { targets } = await getCash();
  if (at !== screenNo) return;
  $('#main').innerHTML = `<p class="muted">How many of each the safe should hold after a bank trip. Saving also works out the latest count again, unless its bank run is done.</p><form id="aim">${boxes(targets, false)}${boxes(targets, true)}<div id="ask"></div>
    <div class="savebar"><div>Total <b id="total"></b></div><button class="go" id="save">Save & recalculate</button></div></form>`;
  wireBoxes(); $('#aim').addEventListener('input', unsavedNote);
  $('#aim').onsubmit = async e => {
    e.preventDefault();
    try { const v = readBoxes(); await saveTargets(Object.fromEntries(MONEY.map(m => [m.key, whole(v[m.key])]))); done(dollars(totalOf(v))); } catch (err) { $('#ask').innerHTML = `<p class="note" role="alert">${esc(err.message)}</p>`; }
  };
}

if (PRACTICE) {
  const bar = $('#practice'), say = () => { bar.innerHTML = `<span>PRACTICE · made-up numbers</span><button type="button">As ${me.role} ⇄</button>`; bar.lastChild.onclick = () => { me.role = { staff: 'manager', manager: 'admin', admin: 'staff' }[me.role]; me.name = `Practice ${me.role}`; say(); home(); }; };
  bar.hidden = false; say(); home();
} else begin();

// ---- With the shared database: signing in, and saying so when something doesn't get through ----
function signIn(message = '') {
  me.name = ''; me.role = 'staff';
  start('SE Operations', '<img class="logo" src="logo.png" alt="Style Encore"><div id="in"></div>');
  signInForm($('#in'), 'Use the same email and password as Backstock Manager. Forgot it? Ask an admin for a new link from there.', message, home);
  $('#in').insertAdjacentHTML('beforeend', '<button type="button" class="plain" id="sos">Emergency numbers</button>'); $('#sos').onclick = () => emergency(() => signIn(message));
}
async function begin() {
  if (window.OPS_CONFIG.env !== 'live') { $('#practice').innerHTML = '<span>TEST · not the real records</span>'; $('#practice').hidden = false; }
  if (!session.signedIn()) return signIn();
  try { await session.enter(); home(); }
  catch (e) {
    if (e.signedOut) return signIn(e.message);
    start('SE Operations', `<p class="note" role="alert">${esc(e.message)}</p><button type="button" class="go" id="retry">Try again</button>`); $('#retry').onclick = begin;
  }
}
// Any screen that could not load or save ends up here. What was typed for a count stays on the phone.
addEventListener('unhandledrejection', e => {
  const x = e.reason; if (PRACTICE || !(x?.offline || x?.status || x?.signedOut)) return;
  if (x.signedOut) return signIn(x.message);
  $('#trouble')?.remove(); document.body.insertAdjacentHTML('beforeend', `<div id="trouble" class="note noprint" role="alert"><span>${esc(x.message)}</span><button type="button" class="act">Home</button></div>`);
  $('#trouble button').onclick = () => { $('#trouble').remove(); home(); };
});
