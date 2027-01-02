// Regular upkeep: jobs that come back, like light bulbs and the HVAC service. What was done and when, and when it is due again.
// Everyone can log a job or set its date; managers and admins decide which jobs are on the list and how often.
import { $, esc, start, screenNo, today, full, reach } from './ui.js?v=74';
import { me, getUpkeep, saveUpkeep, logUpkeep, dateUpkeep, unlogUpkeep, getPeople } from './data.js?v=74';

const OFTEN = [[1, 'Every month'], [2, 'Every 2 months'], [3, 'Every 3 months'], [4, 'Every 4 months'], [6, 'Every 6 months'], [12, 'Once a year'], [0, 'No set time']];
const often = n => OFTEN.find(([m]) => m === n)?.[1] ?? `Every ${n} months`;
const byDate = (a, b) => (a.next || '9').localeCompare(b.next || '9') || a.name.localeCompare(b.name);
// A date with a plan ("Sample company, 9 AM") is a booked visit; without one it is only when the job is due
const state = t => {
  if (!t.next) return { line: 'No date yet', tag: '' };
  if (t.plan) return { line: `Booked: ${full(t.next)}`, tag: t.next < today() ? '<em class="tag bad">Was it done?</em>' : t.next === today() ? '<em class="tag now">Today</em>' : '' };
  return { line: `Due ${full(t.next)}`, tag: t.next <= today() ? '<em class="tag bad">Due now</em>' : t.next <= today(14) ? '<em class="tag">Soon</em>' : '' };
};

// On Home: a booked visit shows to everyone from a week before. A job that is due shows to managers and admins from two weeks before.
export async function showUpkeep(box, open) {
  const list = (await getUpkeep()).filter(t => t.active && t.next && (t.plan ? t.next <= today(7) && (me.manager || t.next >= today()) : me.manager && t.next <= today(14))).sort(byDate);
  if (!box.isConnected) return;
  box.innerHTML = list.map(t => { const s = state(t); return `<button type="button" class="notice upkeep">${s.tag}<p>${esc(t.name)}</p><small>${s.line}${t.plan ? ` · ${esc(t.plan)}` : ''}</small></button>`; }).join('');
  box.querySelectorAll('button').forEach(b => { b.onclick = open; });
}

// The Upkeep tab of Requests. "tabs" is the row of tabs, drawn and wired there.
export async function upkeep(tabs, wireTabs, at, again, said) {
  const [all, people] = await Promise.all([getUpkeep(), getPeople(['service'])]);
  if (at !== screenNo) return;
  const now = all.filter(t => t.active).sort(byDate), gone = all.filter(t => !t.active);
  const card = t => {
    const s = state(t), log = [...t.log].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id), last = log[0], who = people.find(p => p.active && p.name.toLowerCase() === (t.who || '').toLowerCase());
    return `<article class="person"><h3>${esc(t.name)}</h3><p><b>${s.line}</b> ${s.tag}</p>${t.plan ? `<p>${esc(t.plan)}</p>` : ''}<p class="muted">${often(t.every)}${last ? ` · Last done ${full(last.date)}` : ' · Not logged yet'}</p>
      ${last?.notes ? `<p class="notes">${esc(last.notes)}</p>` : ''}${t.notes ? `<p class="muted">${esc(t.notes)}</p>` : ''}${t.who ? `<p class="muted">Call: ${esc(t.who)}</p>` : ''}
      <div class="acts two"><button type="button" class="act strong" data-done="${t.id}">Log it done</button><button type="button" class="act" data-date="${t.id}">Set the date</button>${who ? reach({ phone: who.phone }).replace('act strong', 'act') : ''}${me.manager ? `<button type="button" class="act" data-edit="${t.id}">Edit</button>` : ''}</div>
      ${log.length ? `<details><summary>History (${log.length})</summary>${log.map((l, i) => `<p><b>${full(l.date)}</b>, ${esc(l.by)}${l.notes ? `<br>${esc(l.notes)}` : ''}</p>${i === 0 && (me.manager || l.by === me.name) ? `<button type="button" class="act" data-unlog="${t.id}">Remove this one</button>` : ''}`).join('')}</details>` : ''}</article>`;
  };
  $('#main').innerHTML = `${tabs}${said ? `<p class="note good" role="status">${esc(said)}</p>` : ''}<p class="muted">Jobs that come back. Log each one when it is done, and the app works out when it is due again.</p><div id="problem"></div>
    ${now.map(card).join('') || '<p class="muted">No jobs on the list yet.</p>'}${me.manager ? '<button type="button" class="plain" id="add">+ Add a job</button>' : ''}
    ${me.manager && gone.length ? `<details><summary>Taken off the list (${gone.length})</summary><div class="rows">${gone.map(t => `<button type="button" data-edit="${t.id}"><span><b>${esc(t.name)}</b></span></button>`).join('')}</div></details>` : ''}`;
  wireTabs();
  const on = (name, work) => document.querySelectorAll(`[data-${name}]`).forEach(b => { b.onclick = () => work(all.find(t => t.id === Number(b.dataset[name])), b); });
  on('done', t => doneForm(t, again)); on('date', t => dateForm(t, again)); on('edit', t => jobForm(t, all, people, again));
  on('unlog', async (t, b) => {
    if (b.textContent !== 'Really remove?') { b.textContent = 'Really remove?'; b.classList.add('danger'); return; }
    try { await unlogUpkeep(t.id); again('Removed.'); } catch (e) { $('#problem').innerHTML = `<p class="note" role="alert">Not removed. ${esc(e.message)}</p>`; }
  });
  if ($('#add')) $('#add').onclick = () => jobForm({ active: true, every: 3, log: [] }, all, people, again);
}

const say = t => { $('#ask').innerHTML = `<p class="note" role="alert">${esc(t)}</p>`; };
function form(title, html, again, save) {
  start(title, `<form id="job">${html}<div id="ask"></div><button class="go space">Save</button></form>`, () => again());
  $('#job').onsubmit = async e => {
    e.preventDefault();
    const go = e.target.querySelector('.go'), v = Object.fromEntries([...new FormData(e.target)].map(([k, x]) => [k, x.trim()])); if (go.disabled) return;
    go.disabled = true;
    try { const wrong = await save(v); if (wrong) { go.disabled = false; say(wrong); } } catch (err) { go.disabled = false; say(`Not saved. ${err.message}`); }
  };
}
const doneForm = (t, again) => form('Log it done', `<p class="muted">${esc(t.name)}</p><label class="field">Day it was done<input type="date" name="date" required max="${today()}" value="${today()}"></label>
  <label class="field">Notes <small>(optional)</small><textarea name="notes" rows="3" maxlength="500" placeholder="How many, what kind, who came"></textarea></label>${t.every ? `<p class="muted">${often(t.every)}, so the next date is set for you.</p>` : ''}`, again, async v => {
  if (v.date > today()) return 'That day is still to come. Use Set the date instead.';
  await logUpkeep(t.id, v); again(`Logged: ${t.name}.`);
});
const dateForm = (t, again) => form('Set the date', `<p class="muted">${esc(t.name)}</p><label class="field">Next date<input type="date" name="next" required value="${esc(t.next)}"></label>
  <label class="field">Who is coming, and what time? <small>(if booked)</small><input name="plan" maxlength="120" autocomplete="off" placeholder="HVAC company, 9 AM" value="${esc(t.plan)}"></label><p class="muted">A booked visit shows on everyone's Home from a week before.</p>`, again, async v => {
  if (v.next < today()) return 'That day has already passed.';
  await dateUpkeep(t.id, v); again(v.plan ? 'Booked.' : 'Date saved.');
});
function jobForm(t, all, people, again) {
  form(t.id ? 'Edit job' : 'Add a job', `<label class="field">Job<input name="name" maxlength="80" required autocomplete="off" placeholder="Change the air filters" value="${esc(t.name)}"></label>
    <label class="field">How often?<select name="every">${OFTEN.map(([m, w]) => `<option value="${m}"${m === t.every ? ' selected' : ''}>${w}</option>`).join('')}</select></label>
    <label class="field">Details <small>bulb type, filter size</small><textarea name="notes" rows="2" maxlength="500">${esc(t.notes)}</textarea></label>
    <label class="field">Who to call <small>same name as in Contacts</small><input name="who" maxlength="80" autocomplete="off" list="who" value="${esc(t.who)}"></label><datalist id="who">${people.filter(p => p.active).map(p => `<option value="${esc(p.name)}">`).join('')}</datalist>`, again, async v => {
    if (!v.name) return 'Please type the job.';
    if (all.some(x => x.id !== t.id && x.name.toLowerCase() === v.name.toLowerCase())) return 'This job is already on the list.';
    await saveUpkeep({ ...t, ...v, every: Number(v.every) }); again('Saved.');
  });
  if (!t.id) return;
  $('#job').insertAdjacentHTML('afterend', `<button type="button" class="plain" id="flip">${t.active ? 'Take off the list' : 'Put back on the list'}</button>`);
  $('#flip').onclick = async () => { try { await saveUpkeep({ ...t, active: !t.active }); again('Saved.'); } catch (e) { say(`Not saved. ${e.message}`); } };
}
