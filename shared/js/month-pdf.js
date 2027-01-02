// The month end on one page, for the books: what used to be the printed and scanned last day's sheet. All sums come from cash.js.
import { closeBoxes, dollars, MONEY, totalOf, wasCounted, whole } from './cash.js?v=74';
import { page } from './pdf.js?v=74';

const clock = at => new Date(at).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const long = d => new Date(`${d}T12:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
// m: monthSum(). end: the lock and the safe count, from monthEnd(). days: every date of the month. state(c): '' or what is wrong with a day.
export function monthPdf({ title, kind, m, end, days, state }) {
  const p = page(`${kind}Month end, ${title}`), { c, r } = m.rows.at(-1), L = 40, R = 572, mid = 352, lock = end?.lock, gray = .35;
  p.text(L, 50, 'Style Encore Chesapeake', { size: 17, bold: true }); p.text(L, 68, `${kind}Month end: ${title}`, { size: 13, bold: true });
  p.text(R, 50, lock ? 'LOCKED' : 'NOT LOCKED: MAY STILL CHANGE', { size: 11, bold: true, right: true }); p.text(R, 66, lock ? `${clock(lock.at)} by ${lock.by}` : `Made ${clock(new Date())}`, { size: 9, right: true, gray });

  // The three numbers the books need
  p.box(L, 80, R - L, 58); p.text(L + 10, 95, `For the books, from the last closing: ${long(c.date)}`, { size: 9.5, bold: true });
  [['Cash in the drawers (not the safe)', dollars(r.drawers)], ['New inventory', c.v.newAmt ? dollars(r.newCents) : 'Not typed'], ['Used inventory', c.v.usedAmt ? dollars(r.usedCents) : 'Not typed']].forEach(([word, amount], i) => { const x = L + 10 + i * 190; p.text(x, 111, word, { size: 9 }); p.text(x, 129, amount, { size: 15, bold: true }); });

  // Left: the last day's count
  let y = 160; const head = (x, to, t, more = '') => { p.text(x, y, t, { size: 11, bold: true }); if (more) p.text(to, y, more, { size: 8, right: true, gray, room: to - x - 90 }); p.line(x, y + 4, to, { thick: 1 }); y += 16; };
  const wide = (mid - 24 - L - 62) / r.stations.length, col = i => L + 62 + wide * (i + 1), set = c.set, names = { b: 'bills', r: 'rolls', l: 'loose' };
  head(L, mid - 24, 'Drawers', `Closed by ${c.by || 'no name typed'}${c.fixed ? `, corrected by ${c.fixed.by}` : ''}`);
  r.stations.forEach((s, i) => p.text(col(i), y, s.name, { size: 9, bold: true, right: true })); y += 13;
  closeBoxes(r.stations[0], set).forEach(b => {
    const key = b.key.split('.')[1], what = names[key[0]], coin = set.coins.find(x => String(x.cents) === key.slice(1));
    p.text(L, y, what === 'bills' ? `$${b.cents / 100} bills` : `${coin.name}, ${what}`, { size: 8.5 });
    r.stations.forEach((s, i) => { const q = whole(c.v[`${s.id}.${key}`]); if (s.counted) { p.text(col(i) - 50, y, String(q), { size: 8.5, right: true, gray }); p.text(col(i), y, dollars(q * b.cents), { size: 8.5, right: true }); } }); y += 12;
  });
  p.line(L, y - 8, mid - 24); y += 3; p.text(L, y, 'Total', { size: 9, bold: true }); r.stations.forEach((s, i) => p.text(col(i), y, s.counted ? dollars(s.total) : 'Not counted', { size: 9, bold: true, right: true }));
  y += 15; p.text(L, y, 'All drawers', { size: 10, bold: true }); p.text(mid - 24, y, dollars(r.drawers), { size: 10, bold: true, right: true });

  y += 24; const safe = end?.safe; head(L, mid - 24, 'Safe', safe ? `Counted ${clock(safe.at)} by ${safe.by || 'no name typed'}` : '');
  if (safe) {
    MONEY.filter(k => wasCounted(safe.counts, k) && whole(safe.counts[k.key])).forEach(k => { const q = whole(safe.counts[k.key]); p.text(L, y, k.name, { size: 8.5 }); p.text(L + 140, y, String(q), { size: 8.5, right: true, gray }); p.text(mid - 24, y, dollars(q * k.cents), { size: 8.5, right: true }); y += 12; });
    p.line(L, y - 8, mid - 24); y += 3; p.text(L, y, 'Total safe', { size: 10, bold: true }); p.text(mid - 24, y, dollars(totalOf(safe.counts)), { size: 10, bold: true, right: true });
  } else p.text(L, y, 'No safe count at the month end.', { size: 9 });

  y += 24; head(L, mid - 24, 'The month');
  const qty = k => (c.v[k] ? Number(c.v[k]).toLocaleString('en-US') : 'not typed');
  [['Sales', dollars(m.sales)], ['Buys paid out', dollars(m.buys)], ['Number of buys', m.bought.toLocaleString('en-US')], ['Trades', `${m.trades.toLocaleString('en-US')}${m.trade === null ? '' : ` (${(m.trade * 100).toFixed(1)}%)`}`], ['Inventory pieces, new and used, last day', `${qty('newQty')} / ${qty('usedQty')}`]].forEach(([a, b]) => { p.text(L, y, a, { size: 9 }); p.text(mid - 24, y, b, { size: 9, right: true }); y += 13; });

  // Right: every day
  y = 160; const cols = [mid + 110, mid + 166, R]; head(mid, R, 'Day by day');
  ['Sales', 'Buys', 'Drawers'].forEach((t, i) => p.text(cols[i], y, t, { size: 8.5, bold: true, right: true })); y += 13;
  days.forEach(d => {
    const x = m.rows.find(q => q.c.date === d), bad = x && state(x.c); p.text(mid, y, `${new Date(`${d}T12:00`).toLocaleDateString('en-US', { weekday: 'short' })} ${Number(d.slice(8))}${bad ? ' *' : ''}`, { size: 8.5, gray: x ? 0 : gray });
    if (x) [x.c.v.sales ? dollars(x.r.sales) : '-', dollars(x.r.buys.total), dollars(x.r.drawers)].forEach((t, i) => p.text(cols[i], y, t, { size: 8.5, right: true })); else p.text(mid + 62, y, 'No closing', { size: 8.5, gray }); y += 14.5;
  });
  p.line(mid, y - 9, R); y += 3; p.text(mid, y, 'Month', { size: 9, bold: true }); p.text(cols[0], y, dollars(m.sales), { size: 8.5, bold: true, right: true }); p.text(cols[1], y, dollars(m.buys), { size: 8.5, bold: true, right: true });
  if (m.rows.some(x => state(x.c))) p.text(mid, y + 16, '* Not finished, or something was left blank', { size: 8, gray });
  p.line(L, 752, R, { gray: .6 }); p.text(L, 764, 'Made by the Operations app from the closings saved on the store laptops.', { size: 8, gray });
  return p.blob();
}
