// A whole month of closings on one page, and the same month as an Excel file with a tab for each day, laid out like the closing spreadsheet (admins only, inside Closings).
// It never changes a closing. A month that is over can be locked here, and unlocked by one person only. All sums come from cash.js; the formulas in the file are the spreadsheet's own, so it goes on working in Excel.
import { $, esc, start, screenNo, today, full, handOver } from './ui.js?v=74';
import { PRACTICE, getCloses, monthEnd, lockMonth, unlockMonth } from './data.js?v=74';
import { closing, dollars, missing, monthSum, opening, totalOf, whole } from './cash.js?v=74';
import { workbook, XLSX } from './xlsx.js?v=74';
import { monthPdf } from './month-pdf.js?v=74';

const KIND = PRACTICE ? 'PRACTICE ' : window.OPS_CONFIG.env === 'live' ? '' : 'TEST ';
const first = (ym, n) => { const [y, m] = ym.split('-').map(Number), d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`; };
const title = ym => new Date(`${ym}-01T12:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
const daysOf = ym => { const [y, m] = ym.split('-').map(Number), n = new Date(y, m, 0).getDate(); return Array.from({ length: n }, (_, i) => `${ym}-${String(i + 1).padStart(2, '0')}`); };
const state = c => (c.done === false ? 'Not finished' : missing(c, c.set).length ? 'Not complete' : '');

// open(closing, back) shows one day
export async function month(back, open, ym = today().slice(0, 7)) {
  const at = start(title(ym), '<p class="muted">Loading…</p>', back), [all, end] = await Promise.all([getCloses(first(ym, 1)), monthEnd(ym)]), list = all.filter(c => c.date.startsWith(ym));
  if (at !== screenNo) return;
  const m = monthSum(list), now = today(), days = daysOf(ym).filter(d => d <= now), open_ = m.rows.filter(({ c }) => state(c)), last = m.rows.at(-1), over = ym < now.slice(0, 7);
  const line = ({ c, r }) => `<tr><td><button type="button" class="link" data-day="${c.date}">${day(c.date)}</button></td><td>${c.v.sales ? dollars(r.sales) : '—'}</td><td>${dollars(r.buys.total)}</td><td>${dollars(r.drawers)}</td></tr>${state(c) ? `<tr class="sub"><td colspan="4"><em class="tag bad">${state(c)}</em></td></tr>` : ''}`;
  const day = d => new Date(`${d}T12:00`).toLocaleDateString('en-US', { weekday: 'short', day: 'numeric' }).replace(/^(\d+) (\w+)$/, '$2 $1');
  $('#main').innerHTML = `<div class="month"><button type="button" class="act" id="prev">‹ Prev</button><b>${title(ym)}</b><button type="button" class="act" id="next"${over ? '' : ' disabled'}>Next ›</button></div>
    ${list.length ? `<p class="big space"><span>Sales</span><b>${dollars(m.sales)}</b><small>${list.length} ${list.length === 1 ? 'day' : 'days'} saved</small></p><p class="big space"><span>Buys paid out</span><b>${dollars(m.buys)}</b><small>${m.trade === null ? 'Number of buys not typed' : `${m.bought.toLocaleString('en-US')} buys, ${m.trades.toLocaleString('en-US')} trades (${(m.trade * 100).toFixed(1)}%)`}</small></p>
    ${open_.length ? `<p class="note ask space">${open_.length === 1 ? '1 day is' : `${open_.length} days are`} not finished or not complete, so these totals may change.</p>` : ''}
    <h2>${over ? 'For the books' : 'So far, for the books'}</h2><p class="muted">From the last closing, ${full(last.c.date)}${state(last.c) ? `: ${state(last.c).toLowerCase()}` : ''}. The safe is not in the drawers' total.</p>
    <table class="money"><tbody><tr><td>Cash in the drawers</td><td>${dollars(last.r.drawers)}</td></tr><tr><td>New inventory</td><td>${last.c.v.newAmt ? dollars(last.r.newCents) : 'Not typed'}</td></tr><tr><td>Used inventory</td><td>${last.c.v.usedAmt ? dollars(last.r.usedCents) : 'Not typed'}</td></tr></tbody></table>
    ${over ? lockPart(ym, end, m, days) : ''}<h2>Excel</h2><button type="button" class="${over ? 'plain' : 'go'}" id="excel">Get it in Excel</button><div id="ask"></div><p class="muted">A tab for each day, like the closing spreadsheet, and a summary in front. It is a copy: changing it changes nothing here.</p>
    <h2>Day by day</h2><table class="money all days"><thead><tr><th>Day</th><th>Sales</th><th>Buys</th><th>Drawers</th></tr></thead><tbody>${days.map(d => { const x = m.rows.find(r => r.c.date === d); return x ? line(x) : `<tr class="none"><td>${day(d)}</td><td colspan="3">${d === now ? 'Not closed yet' : 'No closing'}</td></tr>`; }).join('')}</tbody></table>` : '<p class="note ask space">No closing saved in this month.</p>'}`;
  $('#prev').onclick = () => month(back, open, first(ym, -1).slice(0, 7)); $('#next').onclick = () => month(back, open, first(ym, 1).slice(0, 7));
  document.querySelectorAll('[data-day]').forEach(b => { b.onclick = () => open(list.find(c => c.date === b.dataset.day), () => month(back, open, ym)); });
  // Locking asks once more; unlocking asks why
  const redo = said => month(back, open, ym).then(() => { if (said && $('#locksay')) { $('#locksay').innerHTML = `<p class="note good" role="status">✓ ${said}</p>`; $('#monthend').scrollIntoView(); } });
  const tell = e => { if (e.signedOut) throw e; if (at === screenNo) $('#locksay').innerHTML = `<p class="note" role="alert">${esc(e.message)}</p>`; };
  if ($('#pdf')) $('#pdf').onclick = async () => {
    try { const name = `${KIND}Month end ${title(ym)}.pdf`, file = new File([monthPdf({ title: title(ym), kind: KIND, m, end, days: daysOf(ym), state })], name, { type: 'application/pdf' }); if (await handOver(file) && at === screenNo) $('#locksay').innerHTML = `<p class="note good" role="status">✓ The PDF is ready: ${esc(name)}</p>`; } catch (e) { tell(e); }
  };
  if ($('#lock')) $('#lock').onclick = () => { $('#lock').hidden = true; $('#sure').hidden = false; $('#sure').scrollIntoView({ block: 'center' }); };
  if ($('#nolock')) $('#nolock').onclick = () => { $('#lock').hidden = false; $('#sure').hidden = true; };
  if ($('#yeslock')) $('#yeslock').onclick = async e => { e.target.disabled = true; try { await lockMonth(ym); await redo(`${title(ym)} is locked.`); } catch (x) { e.target.disabled = false; tell(x); } };
  if ($('#unlock')) $('#unlock').onsubmit = async e => { e.preventDefault(); const b = $('#unlock button'); b.disabled = true; try { await unlockMonth(ym, $('#why').value); await redo(`${title(ym)} is unlocked. Lock it again when it is corrected.`); } catch (x) { b.disabled = false; tell(x); } };
  if ($('#excel')) $('#excel').onclick = async () => {
    const b = $('#excel'); b.disabled = true; $('#ask').innerHTML = '';
    const say = (words, good) => { if (at === screenNo) $('#ask').innerHTML = `<p class="note ${good ? 'good' : ''}" role="status">${words}</p>`; };
    try { const name = `${KIND}Closings ${title(ym)}.xlsx`; if (await handOver(new File([monthBook(ym, list)], name, { type: XLSX }))) say(`✓ The file is ready: ${esc(name)}`, true); }
    catch (e) { say(esc(e.message)); } finally { b.disabled = false; }
  };
}

// Month end: lock it, and the one page for the books. end is null until setup file 5 is run.
const clock = at => new Date(at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
// Days of one month in few words: "Wed 2, Fri 4 to Wed 30"
const runs = list => {
  const word = d => `${new Date(`${d}T12:00`).toLocaleDateString('en-US', { weekday: 'short' })} ${Number(d.slice(8))}`, groups = [];
  list.forEach(d => { const g = groups.at(-1); if (g && Number(d.slice(8)) === Number(g.at(-1).slice(8)) + 1) g.push(d); else groups.push([d]); });
  return groups.map(g => (g.length > 2 ? `${word(g[0])} to ${word(g.at(-1))}` : g.map(word).join(', '))).join(', ');
};
function lockPart(ym, end, m, days) {
  const lock = end?.lock, names = runs, unfinished = m.rows.filter(({ c }) => c.done === false).map(x => x.c.date), blank = m.rows.filter(({ c }) => c.done !== false && state(c)).map(x => x.c.date), none = days.filter(d => !m.rows.some(r => r.c.date === d));
  const check = lock || !end ? [] : [...(unfinished.length ? [`Not finished: ${names(unfinished)}`] : []), ...(blank.length ? [`Something left blank: ${names(blank)}`] : []), ...(none.length ? [`No closing, fine if the store was closed: ${names(none)}`] : []), ...(end.safe ? [] : ['No safe count at the month end. Count the safe first, then lock.'])];
  const safe = end ? `<p class="muted">${end.safe ? `Safe: ${dollars(totalOf(end.safe.counts))}, counted ${clock(end.safe.at)} by ${esc(end.safe.by || 'no name')}.` : lock ? 'Locked without a safe count.' : ''}</p>` : '';
  return `<section id="monthend"><h2>Month end</h2>${lock ? `<p class="note good">Locked ${clock(lock.at)} by ${esc(lock.by)}. Its closings can't be changed.</p>` : ''}${safe}
    ${check.length ? `<div class="note ask"><b>Before you lock it</b><ul>${check.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
    <button type="button" class="go" id="pdf">Month-end PDF</button><p class="muted">One page for the books: these numbers, the last day's count and every day.${lock ? '' : ' Until the month is locked it says NOT LOCKED.'}</p>
    ${!end ? '<p class="muted">Locking a month needs setup file ops-05 in Supabase.</p>' : lock ? (end.may ? `<details><summary>Unlock this month</summary><form id="unlock"><label class="field">Why does it have to change?<input id="why" maxlength="200" autocomplete="off"></label><button class="plain">Unlock</button></form></details>` : `<p class="muted">${end.who ? `Only ${esc(end.who)} can unlock it.` : 'Nobody is chosen yet who can unlock it.'}</p>`)
      : `<button type="button" class="plain" id="lock">Lock ${title(ym)}</button><div id="sure" class="panel" hidden><p><b>Lock ${title(ym)}?</b> Nobody can change its closings after this.${end.may ? '' : end.who ? ` Only ${esc(end.who)} can unlock it.` : ' Nobody is chosen yet who can unlock it.'}</p><div class="acts"><button type="button" class="act" id="nolock">Not now</button><button type="button" class="act strong" id="yeslock">${check.length ? 'Lock anyway' : 'Yes, lock it'}</button></div></div>`}
    <div id="locksay"></div>
    ${end?.before.length ? `<details><summary>Locked before (${end.before.length})</summary>${end.before.map(b => `<p class="muted">Locked ${clock(b.at)} by ${esc(b.by)}. Unlocked ${clock(b.opened)} by ${esc(b.openedBy)}: ${esc(b.why)}</p>`).join('')}</details>` : ''}</section>`;
}

// ---- The Excel file ----
const serial = date => Math.round((Date.parse(date) - Date.parse('1899-12-30')) / 864e5), usd = n => n / 100, num = x => ((x ?? '') === '' ? undefined : Number(x));
export function monthBook(ym, list) { return workbook(monthSheets(ym, list)); }
export function monthSheets(ym, list) { const m = monthSum(list); return [summary(ym, m), ...m.rows.map(({ c, r }) => daySheet(c, r))]; }

function summary(ym, m) {
  const stations = m.rows.at(-1).c.set.stations, cells = { A1: { v: 'Style Encore Chesapeake', s: 'bold' }, A2: { v: `${KIND}Closings, ${title(ym)}`, s: 'bold' } };
  // [heading, width, style, value, total: 'sum' or nothing]
  const cols = [['Day', 19, 'day', ({ c }) => serial(c.date)], ['Closed by', 15, 'words', ({ c }) => c.by || ''], ['', 13, 'words', ({ c }) => state(c)],
    ['Sales', 12, 'money', ({ c, r }) => (c.v.sales ? usd(r.sales) : undefined), 'sum'], ['Buys', 12, 'money', ({ r }) => usd(r.buys.total), 'sum'],
    ...stations.map(s => [s.name, 11, 'money', ({ r }) => { const x = r.stations.find(y => y.id === s.id); return x?.counted ? usd(x.total) : undefined; }]), ['All drawers', 12, 'money', ({ r }) => usd(r.drawers)], ['Safe', 12, 'money', ({ r }) => (r.safeCounted ? usd(r.safe) : undefined)],
    ['New inv. qty', 12, 'count', ({ c }) => num(c.v.newQty)], ['New inv. $', 13, 'money', ({ c }) => num(c.v.newAmt)], ['Used inv. qty', 12, 'count', ({ c }) => num(c.v.usedQty)], ['Used inv. $', 13, 'money', ({ c }) => num(c.v.usedAmt)],
    ['Gross pft %', 11, 'percent', ({ c }) => (c.v.profit ? Number(c.v.profit) / 100 : undefined)], ['Trades', 8, 'count', ({ c }) => num(c.v.trades), 'sum'], ['No. of buys', 11, 'count', ({ c }) => num(c.v.bought), 'sum'], ['Trade %', 9, 'percent', ({ r }) => r.trade ?? undefined], ['Comments', 50, 'words', ({ c }) => (c.notes || '').replace(/\s*\n\s*/g, ' / ')]];
  const L = i => String.fromCharCode(65 + i), top = 4, end = top + m.rows.length, foot = end + 1;
  cols.forEach(([head, , s, of, total], i) => {
    cells[`${L(i)}${top}`] = { v: head, s: 'head' }; m.rows.forEach((x, n) => { cells[`${L(i)}${top + 1 + n}`] = { v: of(x), s: i === 2 && of(x) ? 'warn' : s }; });
    cells[`${L(i)}${foot}`] = i === 0 ? { v: 'Month', s: 'totalword' } : total ? { f: `SUM(${L(i)}${top + 1}:${L(i)}${end})`, v: m.rows.reduce((n, x) => n + (Math.round((of(x) ?? 0) * 100)), 0) / 100, s: s === 'count' ? 'totalcount' : 'total' } : { s: 'totalword' };
  });
  const at = name => L(cols.findIndex(c => c[0] === name)) + foot; cells[at('Trade %')] = { f: `IFERROR(${at('Trades')}/${at('No. of buys')},0)`, v: m.trade ?? 0, s: 'totalpercent' };
  return { name: 'Summary', cells, widths: cols.map(c => c[1]), wide: true };
}

// One day, in the same places as the closing spreadsheet: registers left, buys beside them, standard and required to the right
function daySheet(c, r) {
  const set = c.set, v = c.v, cells = {}, merges = [], heights = {}, put = (ref, value, s, f) => { cells[ref] = { v: value, s, f }; }, band = (from, to, row, words, s) => { for (let i = from.charCodeAt(0); i <= to.charCodeAt(0); i++) put(`${String.fromCharCode(i)}${row}`, i === from.charCodeAt(0) ? words : '', s); };
  const heads = (row, list) => Object.entries(list).forEach(([k, words]) => put(`${k}${row}`, words, 'head')), qty = k => num(v[k]);
  put('A1', 'Style Encore Chesapeake', 'bold'); put('A2', `${KIND}Cash Count Sheet`, 'bold'); put('A3', serial(c.date), 'day'); merges.push('A3:C3'); put('B3', '', 'day'); put('C3', '', 'day');
  put('E3', `${c.by ? `Closed by ${c.by}` : 'No name'}${state(c) ? ` · ${state(c).toUpperCase()}` : ''}${c.fixed ? ` · Corrected by ${c.fixed.by}` : ''}`, 'bold');
  const B = set.bills.length, needCells = set.bills.map(() => []), drawerCells = [];
  r.stations.forEach((s, i) => {
    const top = 7 + i * 14, h = top + 2, a = top + 4, z = a + B - 1, t = z + 1; let bills = 0, rolls = 0, loose = 0;
    band('A', 'L', top, s.name, 'pos'); band('P', 'R', top, `${s.name} Standard`, 'std'); band('T', 'V', top, `${s.name} Required`, 'req');
    heads(h, { A: 'Bills', B: 'X Qty', C: '$', D: 'Rolled', E: 'Roll $', F: 'X Rolls', G: '$', H: 'Coins', I: 'X Qty', J: '$', L: 'Drawer', P: 'Bills', Q: 'X Qty', R: '$', T: 'Bills', U: 'X Qty', V: '$' });
    set.bills.forEach((b, n) => {
      const y = a + n, k = `${s.id}.b${b}`, std = whole(s.standard[b]), need = s.lines[n].need; bills += whole(v[k]) * b;
      put(`A${y}`, usd(b), 'bill'); put(`B${y}`, qty(k), 'type'); put(`C${y}`, usd(whole(v[k]) * b), 'money', `A${y}*B${y}`);
      put(`P${y}`, usd(b), 'bill'); put(`Q${y}`, std, 'count'); put(`R${y}`, usd(std * b), 'money', `P${y}*Q${y}`); put(`T${y}`, usd(b), 'bill');
      if (s.counted) { put(`U${y}`, need, 'count', `Q${y}-B${y}`); put(`V${y}`, usd(need * b), 'money', `T${y}*U${y}`); needCells[n].push(`U${y}`); } else { put(`U${y}`, '', 'count'); put(`V${y}`, '', 'money'); }
    });
    set.coins.forEach((x, n) => {
      const y = a + 1 + n, rk = `${s.id}.r${x.cents}`, lk = `${s.id}.l${x.cents}`; rolls += whole(v[rk]) * x.roll; loose += whole(v[lk]) * x.cents;
      put(`D${y}`, usd(x.cents), 'bill'); put(`E${y}`, usd(x.roll), 'money'); put(`F${y}`, qty(rk), 'type'); put(`G${y}`, usd(whole(v[rk]) * x.roll), 'money', `E${y}*F${y}`);
      put(`H${y}`, usd(x.cents), 'bill'); put(`I${y}`, qty(lk), 'type'); put(`J${y}`, usd(whole(v[lk]) * x.cents), 'money', `H${y}*I${y}`);
    });
    [['C', bills], ['G', rolls], ['J', loose], ['R', set.bills.reduce((n, b) => n + whole(s.standard[b]) * b, 0)]].forEach(([k, n]) => put(`${k}${t}`, usd(n), 'total', `SUM(${k}${a}:${k}${z})`));
    if (s.counted) { put(`L${t}`, usd(s.total), 'total', `C${t}+G${t}+J${t}`); put(`V${t}`, usd(s.need), 'total', `SUM(V${a}:V${z})`); drawerCells.push(`L${t}`); } else { put(`L${t}`, 'Not counted', 'totalword'); put(`V${t}`, '', 'total'); }
  });
  // Buys: 40 lines as in the spreadsheet, more on a very busy day
  const lines = Math.max(40, ...r.buys.list.map(b => b.line)), zb = 5 + lines, tb = zb + 1;
  band('M', 'O', 4, 'Buys (payouts)', 'buys'); heads(5, { M: 'Buys $', N: 'POS', O: '#' });
  for (let i = 1; i <= lines; i++) { put(`M${5 + i}`, undefined, 'typemoney'); put(`N${5 + i}`, undefined, 'type'); put(`O${5 + i}`, i, 'count'); }
  r.buys.list.forEach(b => { if (b.cents) cells[`M${5 + b.line}`].v = usd(b.cents); if (b.pos) cells[`N${5 + b.line}`].v = b.pos; });
  put(`M${tb}`, usd(r.buys.total), 'total', `SUM(M6:M${zb})`); put(`N${tb}`, 'All buys', 'totalword'); put(`O${tb}`, '', 'totalword');
  r.buys.by.forEach((s, i) => { put(`M${tb + 1 + i}`, usd(s.total), 'money', `SUMIF(N6:N${zb},${s.id},M6:M${zb})`); put(`N${tb + 1 + i}`, s.name, 'label'); });
  if (r.buys.unknown) { const y = tb + 1 + r.buys.by.length; put(`M${y}`, usd(r.buys.unknown), 'money', `SUMIF(N6:N${zb},"",M6:M${zb})`); put(`N${y}`, 'No POS', 'label'); }
  // Under the registers
  const u = 7 + r.stations.length * 14 - 1, h = u + 2, s0 = h + 2;
  put(`J${u}`, 'All drawers', 'bold'); put(`L${u}`, usd(r.drawers), 'total', drawerCells.join('+') || undefined);
  band('A', 'C', u, 'Store Cash', 'band'); heads(h, { A: 'Bills', B: 'X Qty', C: '$' });
  set.safe.forEach((b, n) => { const y = s0 + n, k = `safe.${b}`; put(`A${y}`, usd(b), 'bill'); put(`B${y}`, qty(k), 'type'); put(`C${y}`, usd(whole(v[k]) * b), 'money', `A${y}*B${y}`); });
  const st = s0 + set.safe.length; if (r.safeCounted) put(`C${st}`, usd(r.safe), 'total', `SUM(C${s0}:C${st - 1})`); else { put(`B${st}`, '', 'totalword'); put(`C${st}`, 'Not counted', 'totalword'); }
  put(`E${u}`, 'Sales', 'band'); put(`F${u}`, '', 'band'); put(`G${u}`, num(v.sales), 'typemoney');
  heads(h, { E: 'Inventory', F: 'Qty', G: 'Amt' });
  put(`E${h + 1}`, 'New', 'label'); put(`F${h + 1}`, qty('newQty'), 'type'); put(`G${h + 1}`, num(v.newAmt), 'typemoney'); put(`E${h + 2}`, 'Used', 'label'); put(`F${h + 2}`, qty('usedQty'), 'type'); put(`G${h + 2}`, num(v.usedAmt), 'typemoney');
  put(`E${h + 3}`, 'Total', 'totalword'); put(`F${h + 3}`, r.inventory.qty, 'totalcount', `F${h + 1}+F${h + 2}`); put(`G${h + 3}`, usd(r.inventory.cents), 'total', `G${h + 1}+G${h + 2}`);
  const d = h + 5; band('E', 'G', d, 'Daily Metrics', 'band');
  [['Gross Pft %', v.profit ? Number(v.profit) / 100 : undefined, 'percent'], ['Trades', qty('trades'), 'type'], ['Buys', qty('bought'), 'type']].forEach(([w, x, s], i) => { put(`E${d + 1 + i}`, w, 'label'); put(`F${d + 1 + i}`, '', 'label'); merges.push(`E${d + 1 + i}:F${d + 1 + i}`); put(`G${d + 1 + i}`, x, s); });
  put(`E${d + 4}`, 'Trade %', 'totalword'); put(`F${d + 4}`, '', 'totalword'); put(`G${d + 4}`, r.trade ?? 0, 'totalpercent', `IFERROR(G${d + 2}/G${d + 3},0)`);
  band('T', 'V', u, 'Required Totals', 'req'); heads(h, { T: 'Bills', U: 'X Qty', V: '$' });
  r.need.forEach((x, n) => { const y = s0 + n; put(`T${y}`, usd(x.cents), 'bill'); put(`U${y}`, x.need, 'count', needCells[n].join('+') || undefined); put(`V${y}`, usd(x.need * x.cents), 'money', `T${y}*U${y}`); });
  put(`V${s0 + B}`, usd(r.needTotal), 'total', `SUM(V${s0}:V${s0 + B - 1})`);
  let y = Math.max(d + 4, st, tb + r.buys.by.length + 1) + 2;
  if (c.slip) {
    band('A', 'L', y, `Opening slip${c.slip.done === false ? ' (not finished)' : c.slip.by ? `, by ${c.slip.by}` : ''}`, 'req'); heads(y + 1, { A: 'POS', C: 'Start', G: 'MFS', J: 'MTS', L: 'Opening' });
    opening(c, c.slip.v).forEach((o, i) => { const q = y + 2 + i; put(`A${q}`, o.name, 'label'); put(`C${q}`, o.start === null ? undefined : usd(o.start), 'money'); put(`G${q}`, usd(o.mfs), 'money'); put(`J${q}`, usd(o.mts), 'money'); if (o.open === null) put(`L${q}`, '', 'total'); else put(`L${q}`, usd(o.open), 'total', `C${q}+G${q}-J${q}`); });
    y += 3 + r.stations.length;
  }
  if (c.notes) { band('A', 'O', y, 'Comments about the day', 'band'); for (const k of 'ABCDEFGHIJKLMNO') put(`${k}${y + 1}`, '', 'note'); put(`A${y + 1}`, c.notes, 'note'); merges.push(`A${y + 1}:O${y + 1}`); heights[y + 1] = Math.min(400, 8 + 15 * c.notes.split('\n').reduce((n, l) => n + Math.ceil((l.length || 1) / 105), 0)); y += 2; }
  return { name: String(Number(c.date.slice(8))), cells, merges, heights, widths: [8, 7, 12, 8, 11, 8, 13, 8, 7, 11, 2, 13, 12, 9, 5, 8, 7, 11, 3, 8, 7, 12], print: `A1:O${y}` };
}
