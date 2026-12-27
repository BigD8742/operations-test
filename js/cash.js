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
