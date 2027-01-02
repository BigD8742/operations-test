// The store laptop's closing page, on its own link (/closing/), laid out like the closing spreadsheet. Saving sends the day to the app, where managers and admins read it.
// Unfinished work stays on the laptop. All math is closing() in cash.js.
import { esc, today, full } from './ui.js?v=74';
import { signInForm, eye, wireEye } from './signin.js?v=74';
import { PRACTICE, place, session, me, getClosing, saveClose, undoClose, savedClose, closers, closeDays, closeFor, slipFor, saveSlip, safeFor, saveSafe, lockedMonths } from './data.js?v=74';
import { addUp, closing, closeBoxes, dollars, missing, opening, typedOk, whole } from './cash.js?v=74';

const KEY = place('ops_close_drafts'), SLIP = place('ops_slip_draft'), KIND = PRACTICE ? 'practice' : window.OPS_CONFIG.env === 'live' ? '' : 'test', LINES = 40, $ = s => document.querySelector(s), all = s => [...document.querySelectorAll(s)];
const blank = date => ({ date, by: '', v: {}, buys: [], notes: '', savedAt: null, done: true, changed: false });
const isSafe = k => k.startsWith('safe.'), noSafe = v => Object.fromEntries(Object.entries(v).filter(([k]) => !isSafe(k)));
const isBlank = c => !Object.values(noSafe(c.v)).some(Boolean) && !c.buys.some(b => b?.amount || b?.pos) && !c.notes.trim();
// Unfinished work, one per day, on this laptop
const stored = (key, none) => { try { return JSON.parse(localStorage.getItem(key)) ?? none; } catch { return none; } }, store = (key, x) => { try { localStorage.setItem(key, JSON.stringify(x)); } catch { /* private mode */ } };
const drafts = () => stored(KEY, {}), drop = date => { const d = drafts(); delete d[date]; store(KEY, d); };
const keep = c => store(KEY, { ...drafts(), [c.date]: c });
const bill = b => `$${b / 100}`, coin = c => (c / 100).toFixed(2), clock = at => new Date(at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
// A box shows 20,100.25 and turns back into 20100.25 while someone types in it. Only the plain number is ever kept.
const plain = t => t.replace(/[$,\s]/g, '');
const pretty = i => { const d = i.dataset, t = d.pos !== undefined ? i.value : addUp(i.value) ?? ''; return !t || t === '.' || d.v === 'profit' || d.pos !== undefined ? t : Number(t).toLocaleString('en-US', d.kind === 'money' ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : {}); };
let set, now = null;   // now: what is on the screen, to notice a new day or another laptop's save

const box = (key, label, what = 'count', max = 4) => `<td><input data-v="${key}" data-kind="${what}" data-digits="${what === 'count' ? max : 7}" inputmode="${what === 'count' ? 'numeric' : 'decimal'}" maxlength="80" aria-label="${esc(label)}"></td>`;
const worth = key => `<td class="money" data-worth="${key}"></td>`;

// Rows as in the sheet: the $50 line has no coins beside it
const pos = s => `<table data-station="${s.id}"><caption>${esc(s.name)}</caption><thead><tr><th>Bills</th><th>X Qty</th><th>$</th><th colspan="2">Rolled, if any</th><th>X Rolls</th><th>$</th><th>Coins</th><th>X Qty</th><th>$</th><th>Total drawer</th></tr></thead><tbody>
  ${set.bills.map((b, i) => { const k = set.coins[i - 1]; return `<tr><th>${bill(b)}</th>${box(`${s.id}.b${b}`, `${s.name}, ${bill(b)} bills`)}${worth(`${s.id}.b${b}`)}${k ? `<th>${coin(k.cents)}</th><td class="roll">${dollars(k.roll).replace('.00', '')} roll</td>${box(`${s.id}.r${k.cents}`, `${s.name}, rolls of ${k.name}`)}${worth(`${s.id}.r${k.cents}`)}<th>${coin(k.cents)}</th>${box(`${s.id}.l${k.cents}`, `${s.name}, loose ${k.name}`)}${worth(`${s.id}.l${k.cents}`)}` : '<td class="none" colspan="7"></td>'}<td class="none"></td></tr>`; }).join('')}
  </tbody><tfoot><tr><th colspan="2">Total</th><td data-sum="${s.id}.b"></td><th colspan="3"></th><td data-sum="${s.id}.r"></td><th colspan="2"></th><td data-sum="${s.id}.l"></td><td data-drawer="${s.id}"></td></tr></tfoot></table>`;
const std = s => `<table class="std"><caption>${esc(s.name)} Standard</caption><thead><tr><th>Bills</th><th>X Qty</th><th>$</th></tr></thead><tbody>${set.bills.map(b => `<tr><th>${bill(b)}</th><td>${whole(s.standard[b])}</td><td class="money">${dollars(whole(s.standard[b]) * b)}</td></tr>`).join('')}</tbody><tfoot><tr><th colspan="2">Total</th><td>${dollars(set.bills.reduce((n, b) => n + whole(s.standard[b]) * b, 0))}</td></tr></tfoot></table>`;
const req = s => `<table class="req"><caption>${esc(s.name)} Required</caption><thead><tr><th>Bills</th><th>Standard</th><th>− Count</th><th>= Required</th><th>$</th></tr></thead><tbody>${set.bills.map(b => `<tr><th>${bill(b)}</th><td>${whole(s.standard[b])}</td><td data-count="${s.id}.${b}"></td><td data-need="${s.id}.${b}"></td><td class="money" data-needs="${s.id}.${b}"></td></tr>`).join('')}</tbody><tfoot><tr><th colspan="4">Total</th><td data-needsum="${s.id}"></td></tr></tfoot></table>`;
const needWords = n => (n > 0 ? `Put in ${n}` : n < 0 ? `Take out ${-n}` : '0');

const news = async date => JSON.stringify([today(), await closeDays(), (await safeFor(date)).at, (await slipFor(date))?.at, (await lockedMonths()).includes(date.slice(0, 7))]);
const older = PRACTICE && stored('ops_close_draft', null);   // from before there was one per day
if (older?.date && !drafts()[older.date] && older.changed !== false) keep({ ...blank(older.date), ...older, changed: !isBlank({ ...blank(older.date), ...older }), safeChanged: Object.keys(older.v ?? {}).some(k => isSafe(k) && older.v[k]) });
localStorage.removeItem('ops_close_draft');
const laptop = localStorage.getItem(place('ops_laptop')) ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`; localStorage.setItem(place('ops_laptop'), laptop);
let turn = 0, timer = 0;
// After a Save button: a big green note that stays until somebody types or opens another day (owner: "it looks like nothing happened")
const unsay = () => $('#done')?.remove(), sayDone = (what, more = '') => { unsay(); document.body.insertAdjacentHTML('beforeend', `<div id="done" role="status"><b>✓ ${what} saved ${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</b>${more ? `<span>${esc(more)}</span>` : ''}</div>`); };
// The same box in orange when a Save button could not finish yet (owner, on the store laptops: "nothing happened")
const sayStop = (head, words) => { unsay(); document.body.insertAdjacentHTML('beforeend', `<div id="done" class="stop" role="alert"><b>${esc(head)}</b><span>${esc(words)}</span></div>`); };
// The sheet grows or shrinks to fill the width of the laptop: the whole sheet if it stays easy to read, else up to the standards, else up to the buys. The rest is a scroll to the right, as in Excel.
function fit() {
  const sheet = $('#sheet'); if (!sheet) return;
  sheet.style.setProperty('--fit', 1); const wide = document.documentElement.clientWidth - 4, left = sheet.getBoundingClientRect().left;
  const sizes = ['.req.last', '.std', '.buys'].map(s => $(s)).filter(Boolean).map(e => wide / (e.getBoundingClientRect().right - left + 16));
  sheet.style.setProperty('--fit', Math.min(1.8, Math.floor((sizes.find(n => n >= .88) ?? 1) * 1000) / 1000));
}
addEventListener('resize', fit);

async function draw(date = today(), fixing = false, quiet = false) {   // quiet: nobody asked for it, so it gives way to whoever has started typing
  clearTimeout(timer); await now?.auto?.();
  const mine = ++turn, [base, names, days, rec, safe, seen, locks] = await Promise.all([getClosing(), closers(), closeDays(), closeFor(date), safeFor(date), news(date), lockedMonths()]), isLocked = d => locks.includes(d.slice(0, 7)), shut = isLocked(date);   // shut: the month is locked, so everything is look only. What this laptop hadn't saved stays on it, in case the month is opened again
  // The slip starts from this day's closing once it is saved, before that from the last open day's, however long ago
  const ready = days.filter(d => d.counted && (d.finished || d.date < today())), last = ready.find(d => d.date < today()), from = ready.some(d => d.date === date) ? date : ready.find(d => d.date < date)?.date, slipRec = from === date ? rec : from ? await closeFor(from) : null, found = from ? await slipFor(from) : null; let slip = found;
  const slipOpen = !!from && ready.slice(0, 2).some(d => d.date === from), slipDraft = stored(SLIP, null), sv = slipOpen && slipDraft?.date === from ? slipDraft.v : { ...slip?.v };
  if (mine !== turn || (quiet && now?.busy())) return;
  const draft = shut ? null : drafts()[date], own = draft && (draft.changed || !rec), past = !!rec && rec.done && date !== today(), fix = past && !shut && (fixing || !!own), ro = shut || (past && !fix);   // a finished earlier day is look only, until someone corrects it
  const c = own ? { ...blank(date), ...draft } : rec ? { ...blank(date), by: rec.by, v: { ...rec.v }, buys: rec.buys.map(b => ({ ...b })), notes: rec.notes ?? '', savedAt: rec.at, done: rec.done } : blank(date);
  if (draft?.safeChanged) { Object.entries(draft.v).filter(([k]) => isSafe(k)).forEach(([k, x]) => { c.v[k] = x; }); c.safeChanged = true; } else c.v = { ...c.v, ...safe.v };
  set = past || (shut && rec) ? rec.set : base; now = { date, seen, busy: () => (c.changed && !fix) || Date.now() - touched < 72e5 || c.safeChanged || stored(SLIP, null)?.date === from };
  const others = [...new Set([...Object.values(drafts()).filter(d => d.changed), ...days.filter(d => !d.done && d.date < today())].map(d => d.date))].filter(d => d !== date && !isLocked(d)).sort();
  const closed = d => days.some(x => x.date === d && x.done), word = fix ? 'Cancel correction' : rec?.finished ? 'Undo changes' : 'Start over', saveWord = fix ? 'Save correction' : 'Save closing';
  const slipRow = s => `<tr><th>${esc(s.name)}</th><td>${s.start === null ? 'Not counted' : dollars(s.start)}</td><td>${s.need > 0 ? `Put in ${dollars(s.need)}` : s.need < 0 ? `Take out ${dollars(-s.need)}` : '$0.00'}</td>${['mfs', 'mts'].map(k => `<td><input data-slip="${s.id}.${k}" data-kind="money" inputmode="decimal" maxlength="80" aria-label="${esc(s.name)}, ${k === 'mfs' ? 'money from safe or bank' : 'money to safe'}"></td>`).join('')}<td data-opens="${s.id}"></td></tr>`;
  const slipCard = from ? `<details class="slip" ${slip && slip.done !== false && from !== date ? '' : 'open'}><summary>Opening the registers, from the closing of ${full(from)} <small id="slipstate"></small></summary><div><table><thead><tr><th>Register</th><th>Starting cash<small>last closing count</small></th><th>Needed<small>to reach the standard</small></th><th>MFS<small>money from safe or bank</small></th><th>MTS<small>money to safe</small></th><th>Opening cash<small>starting + MFS − MTS</small></th></tr></thead><tbody>${opening(slipRec, {}).map(slipRow).join('')}</tbody></table>
    ${slipOpen ? `<p><label>Your name <input id="slipby" list="names" maxlength="40"></label><button type="button" id="saveslip">Save opening slip</button><span id="slipsay" role="status"></span></p>` : ''}</div></details>` : '';
  $('#main').innerHTML = `${PRACTICE ? '<div class="practice">PRACTICE · made-up numbers</div>' : KIND ? '<div class="practice">TEST · not the real records</div>' : ''}<form id="close" autocomplete="off">
    <header class="title"><div><h1>Style Encore Chesapeake<small>Cash Count Sheet</small></h1><nav aria-label="Day">${last ? `<button type="button" data-day="${last.date}" ${date === last.date ? 'aria-current="true"' : ''}><small>Last closing</small>${full(last.date)}</button>` : ''}<button type="button" data-day="${today()}" ${date === today() ? 'aria-current="true"' : ''}><small>Today</small>${full(today())}</button></nav>
      <label>Other day <input type="date" id="closeday" max="${today()}" value="${esc(date)}"></label><label>Closed by <input id="by" list="names" maxlength="40" value="${esc(c.by)}"></label><datalist id="names">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist><button type="button" id="print">Print</button>${ro ? '' : `<button type="button" id="fresh">${word}</button>`}</div></header><div id="paper"></div>
    ${shut ? `<p class="tell">Look only: ${new Date(`${date}T12:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })} is locked.${rec ? ` ${full(date)}, closed by ${esc(rec.by || 'no name typed')}, saved ${clock(rec.at)}.${rec.fixed ? ` Corrected by ${esc(rec.fixed.by)}.` : ''}` : ' No closing was saved for this day.'}</p>` : ro ? `<p class="tell">Look only: ${full(date)}, closed by ${esc(rec.by)}, saved ${clock(rec.at)}.${rec.fixed ? ` Corrected by ${esc(rec.fixed.by)}${rec.fixed.why ? `: ${esc(rec.fixed.why)}` : ''}.` : ''} <button type="button" id="fixit">Correct this day</button></p>` : fix ? `<p class="tell fix">Correcting ${full(date)}, closed by ${esc(rec.by)}. The old numbers are kept. ${PRACTICE ? `<label>Your name <input id="fixby" list="names" maxlength="40" value="${esc(c.fixBy ?? '')}"></label>` : me.role === 'laptop' ? `<br>A manager or an admin signs in here for this one save: <label>Email <input id="fixmail" type="email" autocomplete="off"></label><label for="fixpw">Password</label> <span class="pw"><input id="fixpw" type="password" autocomplete="new-password" autocapitalize="none" spellcheck="false">${eye}</span><br>` : `Corrected by ${esc(me.name)}.`}<label>What was wrong? <input id="why" maxlength="200" value="${esc(c.why ?? '')}"></label></p>` : date !== today() ? `<p class="tell">${rec ? 'Not finished: check it and press Save closing. ' : ''}You are entering the closing for ${full(date)}, not today.</p>` : ''}
    ${others.map(d => `<p class="tell">${closed(d) ? `The correction for ${full(d)} is not saved yet.` : `The closing for ${full(d)} is not finished: Save closing was not pressed.`} <button type="button" data-day="${d}">Open it</button></p>`).join('')}
    ${slipCard}
    <div id="sheet">${set.stations.map((s, i) => `<div style="grid-column:1;grid-row:${i + 1}">${pos(s)}</div>`).join('')}
      <table class="buys"><caption>Buys (payouts)</caption><thead><tr><th>Buys $</th><th>POS</th><th>#</th></tr></thead><tbody id="buys"></tbody><tfoot id="bypos"></tfoot></table>
      ${set.stations.map((s, i) => `<div style="grid-column:3;grid-row:${i + 1}">${std(s)}</div><div style="grid-column:4;grid-row:${i + 1}">${req(s)}</div>`).join('')}
      <div class="under"><div>
        <div class="safe"><table><caption>Store Cash (optional)</caption><thead><tr><th>Bills</th><th>X Qty</th><th>$</th></tr></thead><tbody>${set.safe.map(b => `<tr><th>${bill(b)}</th>${box(`safe.${b}`, `Safe, ${bill(b)} bills`)}${worth(`safe.${b}`)}</tr>`).join('')}</tbody><tfoot><tr><th colspan="2">Total safe</th><td id="safetotal"></td></tr></tfoot></table>${date !== today() ? '' : '<div class="safesave"><label>Counted by <input id="safeby" list="names" maxlength="40"></label><button type="button" id="savesafe">Save safe count</button></div>'}<p id="safesay" role="status"></p></div>
        <div class="side"><table><caption>Sales</caption><tbody><tr><th>Sales $</th>${box('sales', 'Sales', 'money', 10)}</tr></tbody></table>
          <table><caption>Inventory</caption><thead><tr><th></th><th>Qty</th><th>Amt $</th></tr></thead><tbody><tr><th>New Inv</th>${box('newQty', 'New inventory, quantity', 'count', 6)}${box('newAmt', 'New inventory, amount', 'money', 10)}</tr><tr><th>Used Inv</th>${box('usedQty', 'Used inventory, quantity', 'count', 6)}${box('usedAmt', 'Used inventory, amount', 'money', 10)}</tr></tbody><tfoot><tr><th>Total Inv</th><td id="invqty"></td><td id="invamt"></td></tr></tfoot></table></div>
        <table class="side-t"><caption>Daily Metrics</caption><tbody><tr><th>Gross Pft %</th>${box('profit', 'Gross profit percent', 'money', 6)}</tr><tr><th>Trades</th>${box('trades', 'Trades')}</tr><tr><th>Buys</th>${box('bought', 'Number of buys')}</tr></tbody><tfoot><tr><th>Trade %</th><td id="trade"></td></tr></tfoot></table></div>
        <label class="notes"><b>Comments about the day</b><span>Any count differences from DRS? Any large sales or buys? Anything else about the day?</span><textarea id="notes" rows="4" maxlength="2000">${esc(c.notes)}</textarea><i id="papernotes"></i></label></div>
      <table class="req last"><caption>Required Totals</caption><thead><tr><th>Bills</th><th>X Qty</th><th>$</th></tr></thead><tbody>${set.bills.map(b => `<tr><th>${bill(b)}</th><td data-all="${b}"></td><td class="money" data-alls="${b}"></td></tr>`).join('')}</tbody><tfoot><tr><th colspan="2">Total</th><td id="allneed"></td></tr></tfoot></table>
    </div>
    <div id="bar"><span>All drawers <b id="drawers"></b></span><span>All buys <b id="allbuys"></b></span><p id="say" role="status"></p>${ro ? '' : `<button id="save">${saveWord}</button>`}</div><nav id="tabs" aria-label="Days of the month"></nav></form>${PRACTICE ? '' : `<p class="who">Signed in as ${esc(me.name)} <button type="button" id="out">Sign out</button></p>`}`;
  const hidePw = $('#fixpw') ? wireEye($('#fixpw')) : () => {};
  if ($('#out')) $('#out').onclick = async () => { await flush(); await session.signOut(); signIn(); };

  const form = $('#close'), buyRow = i => `<tr class="buy"><td><input data-buy="${i}" data-kind="money" inputmode="decimal" maxlength="80" aria-label="Buy ${i + 1}, amount"></td><td><input data-pos="${i}" inputmode="numeric" maxlength="1" aria-label="Buy ${i + 1}, POS"></td><th>${i + 1}</th></tr>`;
  const grow = () => {   // 40 lines as in the sheet, and more when a very busy day fills them
    const used = c.buys.reduce((n, b, i) => (b?.amount || b?.pos ? i + 1 : n), 0), want = Math.max(LINES, used + 3);
    for (let i = all('[data-buy]').length; i < want; i++) { c.buys[i] ??= { amount: '', pos: '' }; $('#buys').insertAdjacentHTML('beforeend', buyRow(i)); $(`[data-buy="${i}"]`).value = c.buys[i].amount; $(`[data-pos="${i}"]`).value = c.buys[i].pos; }
  };
  const text1 = (s, t) => { if ($(s)) $(s).textContent = t; };
  let told = '', checked = false, okMissing = false, okReplace = false;   // checked: Save was tried, so empty boxes are pointed out until they are filled in
  const amount = (s, n, on = true) => { const e = $(s); e.textContent = on ? dollars(n) : '$0.00'; e.classList.toggle('zero', !n); };
  const show = () => {
    all('td input').forEach(i => { if (i !== document.activeElement) { const t = pretty(i); if (i.value !== t) i.value = t; } });
    const r = closing(c, set), text = (s, t) => { $(s).textContent = t; };
    if (slipRec) {
      opening(slipRec, sv).forEach(o => { text(`[data-opens="${o.id}"]`, o.open === null ? '—' : dollars(o.open)); });
      text('#slipstate', !slip ? 'Not filled in yet' : slip.done === false ? `Not finished, saved automatically ${clock(slip.at)}` : `Saved ${clock(slip.at)} by ${slip.by}`);
    }
    text('#safesay', c.safeChanged ? lost || 'Saving…' : safe.at && !safe.done ? `Saved automatically ${clock(safe.at)}. Press Save safe count when you are done.` : safe.at ? `Counted ${clock(safe.at)} by ${safe.by}` : !ro && safe.last ? `Last count: ${clock(safe.last.at)}${safe.last.done ? ` by ${safe.last.by}` : ', not finished'}` : '');
    set.stations.forEach(s => {
      const sums = { b: 0, r: 0, l: 0 };
      closeBoxes(s, set).forEach(b => { const n = whole(c.v[b.key]) * b.cents; sums[b.key.split('.')[1][0]] += n; amount(`[data-worth="${b.key}"]`, n); });
      Object.entries(sums).forEach(([k, n]) => amount(`[data-sum="${s.id}.${k}"]`, n));
    });
    set.safe.forEach(b => amount(`[data-worth="safe.${b}"]`, whole(c.v[`safe.${b}`]) * b));
    r.stations.forEach(s => {
      text(`[data-drawer="${s.id}"]`, s.counted ? dollars(s.total) : 'Not counted');
      s.lines.forEach(l => {
        const k = `${s.id}.${l.cents}`, e = $(`[data-need="${k}"]`);
        text(`[data-count="${k}"]`, s.counted ? whole(c.v[`${s.id}.b${l.cents}`]) : '—'); e.textContent = s.counted ? needWords(l.need) : '—'; e.className = l.need > 0 ? 'in' : l.need < 0 ? 'out' : ''; text(`[data-needs="${k}"]`, s.counted ? dollars(l.need * l.cents) : '—');
      });
      text(`[data-needsum="${s.id}"]`, s.counted ? dollars(s.need) : '—');
    });
    r.need.forEach(n => { const e = $(`[data-all="${n.cents}"]`); e.textContent = needWords(n.need); e.className = n.need > 0 ? 'in' : n.need < 0 ? 'out' : ''; amount(`[data-alls="${n.cents}"]`, n.need * n.cents); });
    text('#allneed', dollars(r.needTotal)); text('#drawers', dollars(r.drawers)); text('#allbuys', dollars(r.buys.total)); text('#safetotal', r.safeCounted ? dollars(r.safe) : 'Not counted');
    $('#bypos').innerHTML = `${r.buys.by.map(s => `<tr><th>${esc(s.name)}</th><td colspan="2">${dollars(s.total)}</td></tr>`).join('')}${r.buys.unknown ? `<tr><th>No POS given</th><td colspan="2">${dollars(r.buys.unknown)}</td></tr>` : ''}<tr class="all"><th>All buys</th><td colspan="2">${dollars(r.buys.total)}</td></tr>`;
    const here = Number(document.activeElement?.closest?.('.buy')?.lastElementChild.textContent), bad = l => l !== here && r.buys.noAmount.some(b => b.line === l);   // no complaint about the line being typed
    all('.buy').forEach((tr, i) => { tr.children[0].classList.toggle('bad', bad(i + 1)); });
    const noAmount = r.buys.noAmount.map(b => b.line).filter(bad);
    text('#say', told || (noAmount.length ? `Buy ${noAmount.join(', ')}: no amount.` : c.savedAt || clash ? (c.changed && fix ? 'Not saved yet. Press Save correction.' : c.changed ? (clash ? `Not in the app: ${clash.by || 'another laptop'} already saved this day, ${clock(clash.at)}. Press Save closing.` : lost || (c.done ? 'Changed since the last save. Save again.' : 'Saving…')) : c.done ? `Saved ${clock(c.savedAt)}. It's in the app.` : `Saved automatically ${clock(c.savedAt)}. Press Save closing when you are done.`) : ''));
    const left = checked ? missing(c, set) : [], point = left.flatMap(m => m.boxes);
    all('[data-v]').forEach(i => i.closest('td').classList.toggle('bad', point.includes(i.dataset.v)));
    if (point.includes('buy')) $('[data-buy="0"]').closest('td').classList.add('bad');
    if (left.length && !told) text('#say', `${c.savedAt && !c.changed ? `Saved ${clock(c.savedAt)}. ` : ''}Still missing: ${left.map(m => m.what).join(', ')}.`);
    // The head and foot of the printed page
    $('#paper').innerHTML = `<h1>Style Encore Chesapeake<small>Cash Count Sheet${KIND ? ` (${KIND})` : ''}</small></h1><p><b>${new Date(`${date}T12:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</b><br>${c.by ? `Closed by ${esc(c.by)}` : 'No name'}${c.savedAt && c.done && !c.changed ? `, saved ${clock(c.savedAt)}` : ' · NOT FINISHED'}${rec?.fixed && !c.changed ? `<br>Corrected by ${esc(rec.fixed.by)}, ${clock(rec.fixed.at)}` : ''}</p><p>All drawers <b>${dollars(r.drawers)}</b><br>All buys <b>${dollars(r.buys.total)}</b></p>`;
    text('#papernotes', c.notes);
    text('#invqty', r.inventory.qty.toLocaleString('en-US')); text('#invamt', dollars(r.inventory.cents)); text('#trade', r.trade === null ? '—' : `${(r.trade * 100).toFixed(1)}%`);
  };
  const calm = () => { const b = $('#save'); if (!b) return; b.textContent = saveWord; b.classList.remove('danger'); };
  // Like Excel's AutoSave: two seconds after the last key, and when the page is left. It asks for nothing and leaves the day "not finished".
  // Typing goes on while a save is on its way, so what was typed meanwhile (edits) stays unsaved, and the next save waits for the answer.
  let touched = 0, clash = null, edits = 0, running = null, again = false, lost = '';
  // The closing, the safe count and the opening slip each save on their own; none of them finishes another.
  let slipChanged = slipOpen && slipDraft?.date === from, slipClash = null; const isToday = date === today(), settle = () => { if (c.changed || c.safeChanged) keep(c); else drop(date); };
  const autoClose = async () => {
    if (ro || fix || !c.changed || isBlank(c)) return;   // a correction is only saved on purpose
    const n = edits, r = await saveClose({ date: c.date, by: c.by, v: noSafe(c.v), buys: c.buys, notes: c.notes, auto: true, base: c.savedAt, laptop });
    if (r.conflict) { clash = r.conflict; return; }
    clash = null; c.savedAt = r.at; c.done = false; c.changed = edits !== n; settle();
  }, autoSafe = async () => {
    if (!c.safeChanged || !isToday) return;
    const n = edits; Object.assign(safe, await saveSafe({ by: $('#safeby')?.value, v: c.v, auto: true, laptop })); c.safeChanged = edits !== n; settle();
  }, autoSlip = async () => {
    if (!slipChanged || (!slip && !Object.values(sv).some(Boolean))) return;
    const n = edits, r = await saveSlip({ date: from, by: $('#slipby')?.value, v: sv, auto: true, base: slip?.at ?? null, laptop });
    if (r.conflict) { slipClash = r.conflict; return; }
    slip = r; if (edits === n) { slipChanged = false; localStorage.removeItem(SLIP); }
  };
  const saveAll = async () => {   // all three start before the first wait, so leaving the page still saves them
    clearTimeout(timer); const no = (await Promise.allSettled([autoClose(), autoSafe(), autoSlip()])).find(r => r.status === 'rejected')?.reason;   // what fails stays on this laptop
    if (!form.isConnected) return;
    lost = !no ? '' : no.offline ? 'Not in the app yet: no connection. It is kept on this laptop and sent again by itself.' : no.signedOut ? `Not in the app yet: this laptop is signed out. It is kept here. Press ${saveWord} to sign in.` : `Not in the app yet. ${no.message}`;
    if (no?.offline) { clearTimeout(timer); timer = setTimeout(auto, 15000); }
    text1('#slipsay', slipClash ? `Not in the app: ${slipClash.by || 'another laptop'} already saved this slip, ${clock(slipClash.at)}. Press Save opening slip to replace it; the first one is kept.` : slipChanged ? lost || 'Not saved yet.' : slip?.done === false ? 'Press Save opening slip when you are done.' : $('#slipsay')?.textContent);
    show(); if (no) return;
    try { const seen = await news(date), list = await closeDays(); if (form.isConnected && now?.auto === flush) { now.seen = seen; tabs(list); } } catch { /* the next look tries again */ }
  }, auto = () => {
    if (running) { again = true; return running; }
    running = saveAll().finally(() => { running = null; if (again) { again = false; if (form.isConnected) soon(); } }); return running;
  }, flush = () => (running ? running.then(auto) : auto());
  const soon = () => { touched = Date.now(); clearTimeout(timer); timer = setTimeout(auto, 2000); };
  now.auto = flush; if (c.changed || c.safeChanged || slipChanged) timer = setTimeout(auto, 2000);
  const changed = () => { soon(); c.changed = true; told = ''; okMissing = okReplace = false; calm(); keep(c); };
  all('[data-v]').forEach(i => { i.value = c.v[i.dataset.v] ?? ''; });
  all('[data-slip]').forEach(i => { i.value = sv[i.dataset.slip] ?? ''; i.readOnly = !slipOpen; });
  grow(); if (ro) all('[data-v], [data-buy], [data-pos], #by, #notes').forEach(i => { i.readOnly = true; i.classList.add('ro'); });
  if (date !== today()) all('[data-v^="safe."]').forEach(i => { i.readOnly = true; i.classList.add('ro'); });   // a safe count is always of now
  all('td input').forEach(i => { i.dataset.was = i.value; }); show(); fit();

  now.checked = () => { checked = true; show(); };
  form.addEventListener('focusin', e => { if (e.target.closest('td')) { e.target.dataset.was = e.target.value = plain(e.target.value); e.target.select(); show(); } });
  form.addEventListener('focusout', () => setTimeout(() => { if (form.isConnected) show(); }));
  // What is typed stays in the box, sums too, until the closer leaves it; only the answer is kept. What can't be typed is refused out loud, never quietly changed.
  const take = i => {
    const d = i.dataset; told = '';
    if (typedOk(i.value, d.kind === 'money', d.digits)) d.was = i.value; else { i.value = d.was ?? ''; told = 'Only numbers here. To add up, use + − or *, like 60+50+20.'; }
    const n = addUp(i.value); if (n === null) told = 'That comes out below zero.';
    return !n || n === '.' ? '' : n;
  };
  form.oninput = e => {
    unsay();
    edits++;
    const i = e.target, d = i.dataset; if (['closeday', 'slipby', 'safeby', 'fixmail', 'fixpw'].includes(i.id)) return;
    if (i.id === 'fixby' || i.id === 'why') { c[i.id === 'why' ? 'why' : 'fixBy'] = i.value; if (c.changed) keep(c); return; }
    if (d.slip) { sv[d.slip] = take(i); store(SLIP, { date: from, v: sv }); slipChanged = true; text1('#slipsay', 'Saving…'); soon(); show(); return; }
    if (isSafe(d.v ?? '')) { c.v[d.v] = take(i); c.safeChanged = true; keep(c); soon(); show(); return; }   // the safe has its own save
    changed();
    if (i.id === 'by') c.by = i.value;
    else if (i.id === 'notes') c.notes = i.value;
    else if (d.pos !== undefined) {   // only a station that exists
      const p = i.value.replace(/\D/g, ''), known = set.stations.some(s => String(s.id) === p);
      if (p && !known) told = `There is no POS ${p}.`;
      c.buys[d.pos].pos = i.value = known ? p : '';
    } else {
      const n = take(i);
      if (d.buy !== undefined) c.buys[d.buy].amount = n; else c.v[d.v] = n;
    }
    grow(); keep(c); show();
  };
  // Enter goes down the column, the way the drawer is counted: all bills, then loose coins, then the next register. Shift+Enter goes back.
  // Rolls are rare, so Enter skips them. A click or an arrow key gets there; from a roll, Enter goes down the rolls and on to the loose coins.
  // Arrow keys move to the box beside, above or below, as in Excel.
  // Enter never leaves its section (registers, buys, safe, sales, inventory, metrics): the closer clicks the next one, as in Excel.
  const isRoll = k => /\.r/.test(k), registers = set.stations.flatMap(s => closeBoxes(s, set).map(b => b.key));
  const slips = ['mfs', 'mts'].flatMap(k => set.stations.map(s => `${s.id}.${k}`));
  const sections = [registers.filter(k => !isRoll(k)), set.safe.map(b => `safe.${b}`), ['sales'], ['newQty', 'usedQty', 'newAmt', 'usedAmt'], ['profit', 'trades', 'bought']];
  // Beside, above or below: first within the section, then the nearest box of the section on that side (up and down never jump far sideways)
  const beside = (i, key) => {
    const td = i.closest('td'), me = i.getBoundingClientRect(), across = key === 'ArrowLeft' || key === 'ArrowRight', back = key === 'ArrowLeft' || key === 'ArrowUp';
    if (td) {
      const tr = td.parentElement, row = [...tr.querySelectorAll('input')], next = back ? tr.previousElementSibling : tr.nextElementSibling;
      const here = across ? row[row.indexOf(i) + (back ? -1 : 1)] : next && [...next.querySelectorAll('input')].find(n => Math.abs(n.getBoundingClientRect().left - me.left) < 2);
      if (here) return here;
    }
    const mid = r => [r.left + r.width / 2, r.top + r.height / 2], [x, y] = mid(me);
    return all('td input, #notes').filter(n => n !== i && (!td || n.closest('table') !== td.closest('table'))).map(n => {
      const r = n.getBoundingClientRect(), gap = key === 'ArrowLeft' ? me.left - r.right : key === 'ArrowRight' ? r.left - me.right : key === 'ArrowUp' ? me.top - r.bottom : r.top - me.bottom, [nx, ny] = mid(r);
      const off = n.id === 'notes' && !across ? 0 : Math.abs(across ? ny - y : nx - x);
      return { n, gap, off, far: gap + off * 3 };
    }).filter(o => o.gap > -2 && (across || o.off < 220)).sort((a, b) => a.far - b.far)[0]?.n;
  };
  // One click selects what is in the box, so typing replaces it. A click on a label or heading goes to its box.
  form.addEventListener('mousedown', e => {
    if (e.button) return;
    const i = e.target.closest('td')?.querySelector('input') ?? (e.target.matches('tbody th') ? e.target.parentElement.querySelector('input') : null);
    const box = i || (e.target.closest('caption, thead') && e.target.closest('table').querySelector('tbody input'));
    if (box && box !== document.activeElement) { e.preventDefault(); box.focus(); box.select(); }
  });
  form.onkeydown = e => {
    if (e.target.id === 'notes') {   // in the comments the arrows move in the text; from its very start they lead out
      if ((e.key === 'ArrowUp' || e.key === 'ArrowLeft') && !e.target.selectionEnd) { e.preventDefault(); beside(e.target, 'ArrowUp')?.focus(); }
      return;
    }
    if (e.key.startsWith('Arrow') && e.target.closest('td') && !e.shiftKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); beside(e.target, e.key)?.focus(); return; }
    if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
    e.preventDefault();
    const i = e.target, d = i.dataset, step = e.shiftKey ? -1 : 1, list = isRoll(d.v ?? '') ? registers : sections.find(x => x.includes(d.v));
    const next = d.slip ? `[data-slip="${slips[slips.indexOf(d.slip) + step]}"]` : d.buy !== undefined ? `[data-buy="${Number(d.buy) + step}"]` : d.pos !== undefined ? `[data-pos="${Number(d.pos) + step}"]` : list ? `[data-v="${list[list.indexOf(d.v) + step]}"]` : '';
    if (next) $(next)?.focus();
  };
  const goTo = d => { unsay(); draw(d).then(() => scrollTo(0, 0)); };
  all('[data-day]').forEach(b => { b.onclick = () => goTo(b.dataset.day); });
  // A tab for every day, as in the Excel sheet. The arrows only turn the month; the sheet stays until a day is clicked.
  let month = date.slice(0, 7);
  const tabs = list => {
    const [y, m] = month.split('-').map(Number), turnTo = n => { const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; }, at = $('#tabs').scrollLeft;
    $('#tabs').innerHTML = `<button type="button" id="before" aria-label="Month before">‹</button><b>${new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</b><button type="button" id="after" aria-label="Next month" ${month >= today().slice(0, 7) ? 'disabled' : ''}>›</button>${Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => {
      const day = `${month}-${String(i + 1).padStart(2, '0')}`, saved = list.find(d => d.date === day), what = saved ? (saved.done ? 'closed' : 'not finished') : day > today() ? '' : 'no closing';
      return `<button type="button" data-tab="${day}" class="${saved ? (saved.done ? 'has' : 'part') : ''}" title="${full(day)}${what ? `: ${what}` : ''}" aria-label="${full(day)}${what ? `, ${what}` : ''}" ${day === date ? 'aria-current="true"' : ''} ${day > today() ? 'disabled' : ''}>${i + 1}</button>`;
    }).join('')}`;
    $('#before').onclick = () => { month = turnTo(-1); tabs(list); }; $('#after').onclick = () => { month = turnTo(1); tabs(list); };
    all('[data-tab]').forEach(b => { b.onclick = () => goTo(b.dataset.tab); }); $('#tabs').scrollLeft = at;
  };
  tabs(days); $('#tabs [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  $('#closeday').onchange = e => { const d = e.target.value; if (d && d <= today()) goTo(d); else e.target.value = date; };
  if ($('#fixit')) $('#fixit').onclick = () => { draw(date, true).then(() => $('#fixby, #fixmail, #why')?.focus()); };
  $('#print').onclick = () => print();
  if (!ro) $('#fresh').onclick = e => { const b = e.target; if (!isBlank(c) && (c.changed || !c.done) && b.textContent === word) { b.textContent = fix ? 'Really cancel?' : rec?.finished ? 'Really undo?' : 'Really clear it?'; b.classList.add('danger'); setTimeout(() => { if (b.isConnected) { b.textContent = word; b.classList.remove('danger'); } }, 4000); return; } clearTimeout(timer); c.changed = false; settle(); undoClose(date).then(() => goTo(date)); };
  if (slipOpen) $('#saveslip').onclick = async () => {
    try { clearTimeout(timer); await running; const n = edits; await saveSlip({ date: from, by: $('#slipby').value, v: sv, laptop }); if (edits === n) { slipChanged = false; localStorage.removeItem(SLIP); } await draw(date); $('.slip').open = true; text1('#slipsay', 'Saved.'); sayDone('Opening slip'); } catch (x) { if (x.signedOut) return signIn(x.message); soon(); text1('#slipsay', x.message); $('#slipby').focus(); sayStop('Opening slip not finished yet', x.message); }
  };
  if ($('#savesafe')) $('#savesafe').onclick = async () => {
    try { clearTimeout(timer); await running; const n = edits; await saveSafe({ by: $('#safeby').value, v: c.v, laptop }); c.safeChanged = edits !== n; settle(); await draw(date); sayDone('Safe count'); } catch (x) { if (x.signedOut) return signIn(x.message); soon(); text1('#safesay', x.message); sayStop('Safe count not finished yet', x.message); }
  };
  form.onsubmit = async e => {
    e.preventDefault(); if (ro) return; hidePw(); clearTimeout(timer); const b = $('#save'), yes = b.classList.contains('danger'), ask = (words, button) => { told = words; b.textContent = button; b.classList.add('danger'); show(); sayStop(button === 'Save anyway' ? 'Not finished yet' : 'Not saved yet', words.replace('Not finished yet. ', '')); }, stop = (words, at) => { told = words; show(); $(at).focus(); sayStop('Not finished yet', words); };
    if ($('#fixmail') && !($('#fixmail').value.trim() && $('#fixpw').value)) return stop('A manager or an admin types their email and password at the top to save a correction.', '#fixmail');
    if ($('#fixby') && !$('#fixby').value.trim()) return stop('Who is correcting it? Type your name at the top.', '#fixby');
    if (!c.by.trim()) return stop('Who closed? Type a name at the top, then press Save closing again.', '#by');
    if (yes) { if (!okMissing && checked && missing(c, set).length) okMissing = true; else okReplace = true; }
    try {
      if (isBlank(c)) throw new Error('Nothing is typed yet.');
      checked = true; const left = missing(c, set);
      if (left.length && !okMissing) {
        ask(`Not finished yet. Still missing: ${left.map(m => m.what).join(', ')}. Type 0 if there were none, or press Save anyway.`, 'Save anyway');
        const first = left[0].boxes[0]; $(first === 'buy' ? '[data-buy="0"]' : `[data-v="${first}"]`).focus(); return;
      }
      await running; const before = await savedClose(c.date);
      if (before && before.at !== c.savedAt && !okReplace) { ask(`${before.by} already saved this day, ${clock(before.at)}. Save yours instead? The first one is kept.`, 'Yes, save mine'); return; }
      b.disabled = true; const n = edits;
      const r = await saveClose({ date: c.date, by: c.by, v: noSafe(c.v), buys: c.buys, notes: c.notes, laptop, fix: fix ? { by: $('#fixby')?.value, email: $('#fixmail')?.value, password: $('#fixpw')?.value, why: $('#why').value } : null }); c.savedAt = r.at; c.changed = !fix && edits !== n;
      settle(); const x = scrollX, y = scrollY; await draw(date); scrollTo(x, y); now.checked?.();
      sayDone(fix ? 'Correction' : 'Closing', left.length ? `Left blank: ${left.map(m => m.what).join(', ')}. You can still fill these in and save again.` : 'Everything is filled in. It\'s in the app.'); return;
    } catch (x) { if (x.signedOut) return signIn(x.message); told = `Not saved. ${x.message}`; sayStop('Not saved', x.message); if (x.offline) soon(); }
    b.disabled = false; calm(); show();
  };
}
// ---- Signing in: once per laptop, with the laptop's own login. What was typed stays on the laptop meanwhile.
function signIn(message = '') { unsay(); turn++; now = null; clearTimeout(timer); signInForm($('#main'), 'Closing count, Style Encore Chesapeake. Sign in once with this laptop\'s own login.', message, () => draw()); }
async function begin() {
  if (!session.on) return draw();
  if (!session.signedIn()) return signIn();
  try { await session.enter(); await draw(); } catch (e) { trouble(e); }
}
function trouble(e) {
  if (e.signedOut) return signIn(e.message);
  if ($('#close')) { $('#say').textContent = e.message; return; }
  $('#main').innerHTML = `<div class="signin"><p class="note" role="alert">${esc(e.message)}</p><button type="button" class="go" id="retry">Try again</button></div>`; $('#retry').onclick = begin;
}
if (session.on) addEventListener('unhandledrejection', e => { if (e.reason?.offline || e.reason?.status || e.reason?.signedOut) trouble(e.reason); });
begin();
// A laptop left on overnight moves to the new day by itself, and shows what another laptop saved, but never while something is unsaved here.
const look = async () => {
  if (!now || now.busy()) return; const { date, seen } = now, was = JSON.parse(seen)[0];
  try { if (await news(date) !== seen && now?.date === date && !now.busy()) await draw(date === was ? today() : date, false, true); } catch (e) { if (e.signedOut) trouble(e); }   // no connection: the next look tries again
};
addEventListener('pagehide', () => now?.auto?.()); addEventListener('focus', look); document.addEventListener('visibilitychange', () => { if (document.hidden) now?.auto?.(); else look(); }); setInterval(look, 60000);
