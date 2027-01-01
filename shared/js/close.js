// Closings in the app: read only. They are typed on the store laptop's own page (/closing/, closing-page.js). Admins only, and nobody changes a count here (owner, 2026-12-31). The top is for the bank run.
import { $, esc, start, keepFresh, screenNo, full, today, goDown, savedNote, unsavedNote } from './ui.js?v=73';
import { getCash, closeDays, getCloses, getClosing, saveStandards } from './data.js?v=73';
import { month } from './month.js?v=73';
import { MONEY, wasCounted, bankRun, closing, totalOf, dollars, missing, opening, whole } from './cash.js?v=73';

const bill = b => `$${b / 100}`, clock = at => new Date(at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
export async function lastClosing() { const [c] = await closeDays(); return c ? `Last: ${full(c.date)}, ${c.done === false ? 'not finished' : c.by}` : ''; }

// What makes up the safe's total: each bill and roll, how many and how much (owner, 2026-12-31)
const inSafe = (id, c, words) => {
  const had = MONEY.filter(m => wasCounted(c.counts, m)), not = MONEY.filter(m => !had.includes(m));
  return `<details id="${id}"><summary>${words}</summary><table class="money"><thead><tr><th></th><th>How many</th><th>Amount</th></tr></thead><tbody>${had.map(m => { const n = whole(c.counts[m.key]); return `<tr><td>${m.name}</td><td>${n}</td><td>${dollars(n * m.cents)}</td></tr>`; }).join('')}</tbody><tfoot><tr><td colspan="2">Total</td><td>${dollars(totalOf(c.counts))}</td></tr></tfoot></table>
    ${not.length ? `<p class="muted">Not counted this time: ${not.map(m => m.name.toLowerCase()).join(', ')}.</p>` : ''}${c.notes ? `<p class="muted notes">Note: ${esc(c.notes)}</p>` : ''}</details>`;
};
// Drawers, MFS needed and the safe. The safe is the latest count wherever it was typed; nothing is subtracted from it, since only a person's count may change it.
function forTheBank(c, safe, full_) {
  const top = (label, amount, small) => `<p class="big"><span>${label}</span><b>${amount}</b><small>${small}</small></p>`, r = c && bankRun(c);
  const has = b => (safe ? whole(safe.counts[`d${b / 100}`]) : '—');
  return `<section id="bank"><h2>For the bank run</h2>
    ${r ? `${c.done === false ? `<p class="note">The closing for ${full(c.date)} is not finished. These numbers may change.</p>` : ''}
    ${top('Cash in the drawers', dollars(r.drawers), `Closing of ${full(c.date)}<br>${r.stations.map(s => `${esc(s.name)} ${dollars(s.total)}`).join(' · ')}`)}
    ${top('Needed for the drawers (MFS)', dollars(r.mfs), `To reach the standard${r.mfs ? `: ${r.stations.filter(s => s.need > 0).map(s => `${esc(s.name)} ${dollars(s.need)}`).join(' · ')}` : ''}${r.mts ? `<br>Goes back to the safe (MTS): ${dollars(r.mts)}` : ''}`)}
    ${r.done ? `<p class="note ${c.slip.done === false ? 'ask' : 'good'}">Opening slip ${c.slip.done === false ? `not finished, last typed ${clock(c.slip.at)}` : `filled in ${clock(c.slip.at)} by ${esc(c.slip.by)}`}: MFS ${dollars(r.done.mfs)}, MTS ${dollars(r.done.mts)}.</p>` : ''}` : '<p class="note ask">No closing yet with the drawers counted.</p>'}
    ${safe ? top('Cash in the safe', dollars(totalOf(safe.counts)), safe.done === false ? `<em class="tag bad">Not finished</em> Last typed ${clock(safe.at)}${safe.by ? ` by ${esc(safe.by)}` : ''}. Some bills may be missing.${full_ ? `<br>Last finished count: ${dollars(totalOf(full_.counts))}, ${clock(full_.at)} by ${esc(full_.by)}` : ''}` : `Counted ${clock(safe.at)} by ${esc(safe.by)}`) : top('Cash in the safe', 'Not counted', 'No safe count yet')}
    ${safe ? inSafe('safebills', safe, 'See every bill in the safe') : ''}${safe?.done === false && full_ ? inSafe('safebefore', full_, 'See the last finished count') : ''}
    ${r ? `<table class="money"><thead><tr><th>Bills</th><th>Drawers need</th><th>In the safe</th></tr></thead><tbody>${c.set.safe.map(b => { const n = r.bills.find(x => x.cents === b)?.need ?? 0; return `<tr><td>${bill(b)}</td><td>${n < 0 ? `${-n} go back` : n}</td><td>${has(b)}</td></tr>`; }).join('')}</tbody></table>` : ''}</section>`;
}

const BATCH = 40;   // the database sends this many days at a time
export async function closings(back, had = [], quiet = false) {   // quiet: looking again, without "Loading" or jumping to the top
  const at = quiet ? screenNo : start('Closings', '<p class="muted">Loading…</p>', back), [got, { counts }] = await Promise.all([getCloses(had.at(-1)?.date), getCash()]), list = [...had, ...got];
  if (at !== screenNo) return;
  const open = quiet ? [...document.querySelectorAll('#bank details[open]')].map(d => d.id) : [];
  $('#main').innerHTML = `${forTheBank(list.find(c => bankRun(c).stations.length && (c.date < today() || [c, ...c.earlier].some(x => x.done !== false))), counts.find(c => !c.cleared), counts.find(c => !c.cleared && c.done !== false))}<h2>Every closing</h2><button type="button" class="plain months" id="month">A whole month, and Excel</button>${list.length ? `<div class="rows">${list.map((c, i) => { const r = closing(c, c.set); return `<button type="button" data-close="${i}"><span><b>${full(c.date)}</b><small>${esc(c.by || 'No name')}, ${clock(c.at)}<br>Drawers ${dollars(r.drawers)} · buys ${dollars(r.buys.total)}${c.notes ? '<br>Has comments' : ''}${c.fixed ? '<br>Corrected' : ''}</small>${c.done === false ? '<em class="tag bad">Not finished</em>' : missing(c, c.set).length ? '<em class="tag bad">Not complete</em>' : ''}</span></button>`; }).join('')}</div>` : '<p class="note ask">No closing saved yet.</p>'}${got.length === BATCH ? '<button type="button" class="plain" id="older">Show earlier days</button>' : ''}
    <p class="muted">Only to look at. Closings are typed and changed on the store laptop, on their own page: <a href="closing/" target="_blank" rel="noopener">open the laptop page</a>. It has only the closing count, not the rest of the app.</p>`;
  open.forEach(id => { const d = document.getElementById(id); if (d) d.open = true; });
  if (!had.length) keepFresh(() => closings(back, [], true));
  $('#month').onclick = () => month(() => closings(back), one);
  if ($('#older')) $('#older').onclick = () => closings(back, list);
  document.querySelectorAll('[data-close]').forEach(b => { b.onclick = () => one(list[b.dataset.close], () => closings(back)); });
}

const table = (rows, foot = '') => `<table class="money"><tbody>${rows.map(r => `<tr>${r.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody>${foot ? `<tfoot><tr>${foot.map(x => `<td>${x}</td>`).join('')}</tr></tfoot>` : ''}</table>`;
function one(c, back) {
  const r = closing(c, c.set), left = missing(c, c.set), n = k => (c.v[k] ? (k === 'profit' ? esc(c.v[k]) : Number(c.v[k]).toLocaleString('en-US')) : '—'), money = k => (c.v[k] ? dollars(Math.round(Number(c.v[k]) * 100)) : '—');
  const move = x => (x > 0 ? `Put in ${x}` : x < 0 ? `Take out ${-x}` : '0');
  start(full(c.date), `<p class="muted">Closed by ${esc(c.by || 'no name typed')}, saved ${clock(c.at)}${c.fixed ? `<br>Corrected by ${esc(c.fixed.by)}, ${clock(c.fixed.at)}${c.fixed.why ? `: ${esc(c.fixed.why)}` : ''}` : ''}</p>
    ${c.done === false ? '<p class="note">Not finished: this was saved automatically. Nobody pressed Save closing.</p>' : ''}
    ${left.length ? `<p class="note">Not filled in: ${esc(left.map(m => m.what).join(', '))}.</p>` : ''}
    ${c.notes ? `<h2>Comments</h2><p class="big notes">${esc(c.notes)}</p>` : ''}
    <h2>Drawers</h2>${table(r.stations.map(s => [esc(s.name), s.counted ? dollars(s.total) : 'Not counted']), ['All drawers', dollars(r.drawers)])}
    <h2>Opening slip</h2>${c.slip ? `<p class="muted">${c.slip.done === false ? `Not finished, last typed ${clock(c.slip.at)}` : `Saved ${clock(c.slip.at)} by ${esc(c.slip.by)}`}</p>${table([['', 'MFS', 'MTS', 'Opening'], ...opening(c, c.slip.v).filter(o => o.open !== null || o.mfs || o.mts).map(o => [esc(o.name), dollars(o.mfs), dollars(o.mts), o.open === null ? '—' : dollars(o.open)])])}` : '<p>Not filled in</p>'}
    <h2>Refill, all registers</h2>${table(r.need.map(x => [`${bill(x.cents)} bills`, move(x.need), dollars(x.need * x.cents)]), ['Total', '', dollars(r.needTotal)])}
    <details><summary>Refill for each register</summary>${r.stations.filter(s => s.counted).map(s => `<h2>${esc(s.name)}</h2>${table(s.lines.map(l => [`${bill(l.cents)} bills`, `${whole(s.standard[l.cents])} − ${whole(c.v[`${s.id}.b${l.cents}`])}`, move(l.need)]))}`).join('')}</details>
    <h2>Safe</h2>${r.safeCounted ? table(c.set.safe.map(b => [`${bill(b)} bills`, whole(c.v[`safe.${b}`]), dollars(whole(c.v[`safe.${b}`]) * b)]), ['Total', '', dollars(r.safe)]) : '<p>Not counted</p>'}
    <h2>Buys</h2>${table([...r.buys.by.map(s => [esc(s.name), s.count, dollars(s.total)]), ...(r.buys.unknown ? [['No POS given', '', dollars(r.buys.unknown)]] : [])], ['All buys', r.buys.list.length, dollars(r.buys.total)])}
    <details><summary>Every buy</summary>${table(r.buys.list.map(b => [b.line, b.pos ? `POS ${b.pos}` : 'No POS', dollars(b.cents)]))}</details>
    <h2>Inventory</h2>${table([['New', n('newQty'), money('newAmt')], ['Used', n('usedQty'), money('usedAmt')]], ['Total', r.inventory.qty.toLocaleString('en-US'), dollars(r.inventory.cents)])}
    <h2>Sales and metrics</h2>${table([['Sales', money('sales')], ['Gross profit', c.v.profit ? `${n('profit')}%` : '—'], ['Trades', n('trades')], ['Buys', n('bought')], ['Trade %', r.trade === null ? '—' : `${(r.trade * 100).toFixed(1)}%`]])}
    ${c.earlier.length ? `<details><summary>Saved before (${c.earlier.length})</summary><div class="rows">${c.earlier.map((e, i) => `<button type="button" data-earlier="${i}"><span><b>${clock(e.at)}</b><small>${esc(e.by || 'No name')}${e.done === false ? ', saved automatically' : ''}</small></span></button>`).join('')}</div></details>` : ''}`, back);
  document.querySelectorAll('[data-earlier]').forEach(b => { b.onclick = () => one({ ...c.earlier[b.dataset.earlier], earlier: [] }, () => one(c, back)); });
}

// Admins: how many of each bill every register starts the day with
export async function standards(back) {
  const at = start('Register standards', '<p class="muted">Loading…</p>', back), set = await getClosing();
  if (at !== screenNo) return;
  $('#main').innerHTML = `<p class="muted">How many of each bill every register should hold after closing. The closing count uses this for the refill.</p><form id="std">${set.stations.map(s => `<h2>${esc(s.name)}<span data-sum="${s.id}"></span></h2><div class="boxes">${set.bills.map(b => `<label><span><b>${bill(b)} bills</b></span><input inputmode="numeric" maxlength="4" autocomplete="off" placeholder="0" data-std="${s.id}.${b}" value="${esc(s.standard[b] ?? '')}"></label>`).join('')}</div>`).join('')}<div id="ask"></div><button class="go space" id="save">Save</button></form>`;
  goDown([...document.querySelectorAll('[data-std]')], $('#save'));
  const read = id => Object.fromEntries(set.bills.map(b => [b, whole($(`[data-std="${id}.${b}"]`).value)]));
  const show = () => set.stations.forEach(s => { const v = read(s.id); $(`[data-sum="${s.id}"]`).textContent = dollars(set.bills.reduce((n, b) => n + v[b] * b, 0)); });
  $('#std').oninput = e => { e.target.value = e.target.value.replace(/\D/g, ''); show(); unsavedNote(); }; show();
  $('#std').onsubmit = async e => { e.preventDefault(); try { await saveStandards(Object.fromEntries(set.stations.map(s => [s.id, read(s.id)]))); savedNote(set.stations.map(s => `${esc(s.name)} ${$(`[data-sum="${s.id}"]`).textContent}`).join(' · ')); } catch (x) { $('#ask').innerHTML = `<p class="note" role="alert">Not saved. ${esc(x.message)}</p>`; } };
}
