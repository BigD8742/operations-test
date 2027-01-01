// The safe count. This is the ONLY place the cash is calculated: the result, bank form and past counts all use it.
// Money is in whole cents, so penny rolls (50 cents) never cause rounding trouble.
export const MONEY = [
  ['d100', '$100 bills', 10000], ['d50', '$50 bills', 5000], ['d20', '$20 bills', 2000], ['d10', '$10 bills', 1000],
  ['d5', '$5 bills', 500], ['d2', '$2 bills', 200], ['d1', '$1 bills', 100],
  ['qtrs', 'Quarter rolls', 1000], ['dimes', 'Dime rolls', 500], ['nkls', 'Nickel rolls', 200], ['pennies', 'Penny rolls', 50]
].map(([key, name, cents]) => ({ key, name, cents, roll: name.endsWith('rolls') }));

export const dollars = cents => (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
export const whole = v => { const n = Number(v); return Number.isInteger(n) && n >= 0 ? n : 0; };
export const totalOf = counts => MONEY.reduce((sum, m) => sum + whole(counts[m.key]) * m.cents, 0);

// Coins aren't counted every day. A kind of roll left empty was not counted, so it stays out of the comparison and out of both totals.
// An empty bill box means none, as in the old app.
export const wasCounted = (counts, m) => !m.roll || (counts[m.key] ?? '') !== '';
export const clean = v => Object.fromEntries(MONEY.filter(m => wasCounted(v, m)).map(m => [m.key, whole(v[m.key])]));

// Each bill and roll is compared with its own target. Above it goes to the bank, below it comes from the bank, and the two sides
// are added up separately. Never use "target total minus cash total": it is wrong when some are over and others under.
export function compare(counts, targets) {
  const lines = MONEY.filter(m => wasCounted(counts, m)).map(m => {
    const count = whole(counts[m.key]), target = whole(targets[m.key]), diff = count - target;
    return { ...m, count, target, diff, value: Math.abs(diff) * m.cents };
  });
  const deposit = lines.filter(l => l.diff > 0), withdraw = lines.filter(l => l.diff < 0);
  const add = list => list.reduce((sum, l) => sum + l.value, 0);
  return { lines, deposit, withdraw, total: totalOf(counts), targetTotal: lines.reduce((sum, l) => sum + l.target * l.cents, 0), depositTotal: add(deposit), withdrawTotal: add(withdraw) };
}

// When nobody counted. Buys are paid from the POS stations (registers), and the safe refills those. So once every station is back to its
// usual amount, the safe holds: the last count, less cash paid for buys since, plus cash taken in since. True only if the stations were full at the count.
// Only totals: nobody knows which bills went out.
// Once the bank run is done, the safe went back to its target, so the estimate starts there.
// "extra" is cash wanted on top of the target, for a big buy. All in cents. Below zero, "bring" means there is more than needed.
export const cents = v => { const n = Number(String(v ?? '').replace(/[$,\s]/g, '')); return n > 0 && Number.isFinite(n) ? Math.round(n * 100) : 0; };
export function estimate(count, { buys = 0, sales = 0, extra = 0 }) {
  const { total, targetTotal } = compare(count.counts, count.targets), now = (count.bank ? targetTotal : total) - buys + sales;
  return { now, bring: targetTotal + extra - now };
}

// ---- The closing count, as in the closing spreadsheet ----
// "set" holds the settings: stations with their standard number of each bill, the bills and coins, and what a full roll is worth.
// "c" is what was typed: v = the boxes ("2.b2000" twenties at station 2, "2.r25" quarter rolls, "2.l25" loose quarters, "safe.10000" hundreds in the safe), buys = [{ amount, pos }].
export const closeBoxes = (s, set) => [...set.bills.map(b => ({ key: `${s.id}.b${b}`, cents: b })), ...set.coins.map(c => ({ key: `${s.id}.r${c.cents}`, cents: c.roll })), ...set.coins.map(c => ({ key: `${s.id}.l${c.cents}`, cents: c.cents }))];
const typed = x => (x ?? '') !== '', sum = (list, of) => list.reduce((n, x) => n + of(x), 0);
export function closing(c, set) {
  const v = c.v ?? {}, stations = set.stations.map(s => {
    const boxes = closeBoxes(s, set), counted = boxes.some(b => typed(v[b.key]));   // a drawer nobody typed in is "not counted", not an empty drawer
    const lines = set.bills.map(b => ({ cents: b, need: counted ? whole(s.standard[b]) - whole(v[`${s.id}.b${b}`]) : 0 }));   // above zero: put in; below: take out
    return { ...s, counted, lines, total: sum(boxes, b => whole(v[b.key]) * b.cents), need: sum(lines, l => l.need * l.cents) };
  });
  const need = set.bills.map(b => ({ cents: b, need: sum(stations, s => s.lines.find(l => l.cents === b).need) }));
  const buys = (c.buys ?? []).map((b, i) => ({ line: i + 1, cents: cents(b?.amount), pos: Number(b?.pos) || null })).filter(b => b.cents || b.pos);
  const trades = whole(v.trades), bought = whole(v.bought);
  return {
    stations, need, needTotal: sum(need, n => n.need * n.cents), drawers: sum(stations, s => s.total),
    safeCounted: set.safe.some(b => typed(v[`safe.${b}`])), safe: sum(set.safe, b => whole(v[`safe.${b}`]) * b),
    buys: { unknown: sum(buys.filter(b => !b.pos), b => b.cents), list: buys, total: sum(buys, b => b.cents), noAmount: buys.filter(b => !b.cents), noPos: buys.filter(b => !b.pos), by: set.stations.map(s => ({ ...s, total: sum(buys.filter(b => b.pos === s.id), b => b.cents), count: buys.filter(b => b.pos === s.id).length })) },
    inventory: { qty: whole(v.newQty) + whole(v.usedQty), cents: cents(v.newAmt) + cents(v.usedAmt) },
    trade: bought ? trades / bought : null
  };
}
// A month: every closing with its sums, oldest first, and the month's totals. Drawers and inventory are never added up over days; the last day's are the ones that count.
export function monthSum(list) {
  const rows = [...list].sort((a, b) => a.date.localeCompare(b.date)).map(c => ({ c, r: { ...closing(c, c.set), sales: cents(c.v.sales), newCents: cents(c.v.newAmt), usedCents: cents(c.v.usedAmt) } }));
  const trades = sum(rows, x => whole(x.c.v.trades)), bought = sum(rows, x => whole(x.c.v.bought));
  return { rows, sales: sum(rows, x => x.r.sales), buys: sum(rows, x => x.r.buys.total), trades, bought, trade: bought ? trades / bought : null };
}
// What a finished day still needs (owner, 2026-12-31): every register that isn't a backup, buys, sales, inventory, daily metrics. Never the safe. A typed 0 counts as filled in.
// "boxes" are the ones to point at.
export function missing(c, set) {
  const v = c.v ?? {}, out = [], need = (what, keys, all = false) => { const empty = keys.filter(k => !typed(v[k])); if (all ? empty.length : empty.length === keys.length) out.push({ what, boxes: empty }); };
  set.stations.filter(s => !s.backup).forEach(s => { need(`${s.name} bills`, set.bills.map(b => `${s.id}.b${b}`)); need(`${s.name} coins`, set.coins.map(k => `${s.id}.l${k.cents}`)); });
  const buys = c.buys ?? []; if (!buys.some(b => typed(b?.amount))) out.push({ what: 'buys', boxes: ['buy'] });
  need('sales', ['sales']); need('new inventory', ['newQty', 'newAmt'], true); need('used inventory', ['usedQty', 'usedAmt'], true);
  need('gross profit %', ['profit']); need('trades', ['trades']); need('number of buys', ['bought']);
  return out;
}
// The opening slip, as on the cash envelopes: each register starts with its last closing count, plus money from the safe (MFS), minus money to the safe (MTS).
export function opening(c, slip = {}) {
  return closing(c, c.set).stations.map(s => {
    const mfs = cents(slip[`${s.id}.mfs`]), mts = cents(slip[`${s.id}.mts`]), start = s.counted ? s.total : null;
    return { id: s.id, name: s.name, start, need: s.counted ? s.need : 0, mfs, mts, open: start === null ? null : start + mfs - mts };
  });
}
// What the owner needs before a bank run, from the last closing: cash in the drawers, and what each register needs from the safe (MFS) or gives back (MTS)
export function bankRun(c) {
  const r = closing(c, c.set), counted = r.stations.filter(s => s.counted), add = (list, k) => list.reduce((n, s) => n + s[k], 0), slip = c.slip ? opening(c, c.slip.v) : null;
  return { drawers: r.drawers, stations: counted, mfs: add(counted.filter(s => s.need > 0), 'need'), mts: -add(counted.filter(s => s.need < 0), 'need'), bills: r.need, net: r.needTotal, done: slip && { mfs: add(slip, 'mfs'), mts: add(slip, 'mts') } };
}
// A box may hold a sum, as in Excel: 60+50+20, =6*20-5. typedOk says whether the text can be typed at all; addUp gives the plain number, '' for nothing and null when it comes out below zero.
const signs = t => String(t ?? '').replace(/[$,\s]/g, '').replace(/[x×]/gi, '*').replace(/[−–]/g, '-');
export function typedOk(text, money, digits = 7) {
  const n = money ? `(?:\\d{1,${digits}}(?:\\.\\d{0,2})?|\\.\\d{0,2})` : `\\d{1,${digits}}`;
  return new RegExp(`^=?(?:${n}(?:[+*-]${n})*[+*-]?)?$`).test(signs(text));
}
export function addUp(text) {
  const t = signs(text).replace(/^=/, '').replace(/[+*-]$/, ''); if (!/[+*-]/.test(t)) return t;
  const n = t.replace(/-/g, '+-').split('+').reduce((sum, part) => sum + Math.round(part.replace('-', '').split('*').reduce((a, b) => a * Number(b), 1) * 100) * (part.startsWith('-') ? -1 : 1), 0);
  return n < 0 ? null : (n / 100).toFixed(2).replace(/\.00$/, '');
}
// What is saved of a closing: empty boxes left out. Buys stay on the line where they were typed until the day is finished.
export function tidyClose(v, buys, auto) {
  const typed = Object.fromEntries(Object.entries(v).filter(([, x]) => x !== '' && x != null).map(([k, x]) => [k, String(x)])), list = Array.from(buys, b => ({ amount: String(b?.amount ?? ''), pos: String(b?.pos ?? '') })), used = b => b.amount || b.pos;
  return { typed, lines: auto ? list.slice(0, list.reduce((n, b, i) => (used(b) ? i + 1 : n), 0)) : list.filter(used) };
}
// A safe count as the closing sheet's boxes
export const safeBoxes = counts => (counts ? Object.fromEntries([100, 50, 20, 10, 5, 1].filter(b => counts[`d${b}`] !== undefined).map(b => [`safe.${b * 100}`, String(counts[`d${b}`])])) : {});
