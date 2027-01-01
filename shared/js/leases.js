// Lease details, for admins only: when each lease ends, the last day to give renewal notice, and what was agreed.
// The database must refuse everyone else; not showing the button is not enough.
import { $, esc, start, screenNo, today, full, reach } from './ui.js?v=70';
import { me, getLeases, saveLease } from './data.js?v=70';

const AHEAD = 190;   // days before the deadline that the reminder starts
const deadline = l => l.notice || l.end || '';
const what = l => (l.notice ? 'Renewal notice due' : 'Lease ends');
const tag = l => { const d = deadline(l); return !d || d > today(AHEAD) ? '' : d < today() ? '<em class="tag bad">Date has passed</em>' : '<em class="tag bad">Coming up</em>'; };
const byDate = (a, b) => (deadline(a) || '9').localeCompare(deadline(b) || '9') || a.name.localeCompare(b.name);

export async function showLeases(box, open) {
  if (!me.admin) return;
  const list = (await getLeases()).filter(l => !l.removed && tag(l)).sort(byDate);
  if (!box.isConnected) return;
  box.innerHTML = list.map(l => `<button type="button" class="notice">${tag(l)}<p>${esc(l.name)}</p><small>${what(l)} ${full(deadline(l))} · Only admins see this</small></button>`).join('');
  box.querySelectorAll('button').forEach(b => { b.onclick = open; });
}

export async function leases(back, said = '') {
  const again = t => leases(back, t), at = start('Lease details', '<p class="muted">Loading…</p>', back);
  const all = await getLeases();
  if (at !== screenNo) return;
  const now = all.filter(l => !l.removed).sort(byDate), gone = all.filter(l => l.removed);
  const line = (label, v) => (v ? `<p><b>${label}:</b> ${esc(v)}</p>` : ''), text = (label, v) => (v ? `<p class="notes"><b>${label}:</b> ${esc(v)}</p>` : '');
  const card = l => `<article class="person"><h3>${esc(l.name)}</h3><p><b>${deadline(l) ? `${what(l)} ${full(deadline(l))}` : 'No dates yet'}</b> ${tag(l)}</p>
    ${line('Starts', l.start && full(l.start))}${l.notice ? line('Ends', l.end && full(l.end)) : ''}${line('Landlord', l.who)}${text('Renewal options', l.options)}${text('Rent and increases', l.rent)}${text('Notes', l.notes)}
    <div class="acts">${l.phone ? reach({ phone: l.phone }).replace('act strong', 'act') : ''}${l.email ? reach({ email: l.email }) : ''}<button type="button" class="act" data-edit="${l.id}">Edit</button></div></article>`;
  $('#main').innerHTML = `${said ? `<p class="note good" role="status">${esc(said)}</p>` : ''}<p class="muted">Only admins can see this page. A reminder shows on your Home from ${AHEAD} days before the deadline.</p>
    ${now.map(card).join('') || '<p class="muted">No leases yet.</p>'}<button type="button" class="go space" id="add">+ Add a lease</button>
    ${gone.length ? `<details><summary>Removed (${gone.length})</summary><div class="rows">${gone.map(l => `<button type="button" data-edit="${l.id}"><span><b>${esc(l.name)}</b></span></button>`).join('')}</div></details>` : ''}`;
  $('#add').onclick = () => edit({}, again);
  document.querySelectorAll('[data-edit]').forEach(b => { b.onclick = () => edit(all.find(l => l.id === Number(b.dataset.edit)), again); });
}

function edit(l, again) {
  const box = (name, label, hint = '', more = '') => `<label class="field">${label}${hint ? ` <small>${hint}</small>` : ''}<input name="${name}" maxlength="120" autocomplete="off" value="${esc(l[name])}" ${more}></label>`;
  const area = (name, label, hint = '') => `<label class="field">${label}${hint ? ` <small>${hint}</small>` : ''}<textarea name="${name}" rows="3" maxlength="2000">${esc(l[name])}</textarea></label>`;
  start(l.id ? 'Edit lease' : 'Add a lease', `<form id="lease">${box('name', 'Lease', 'which space', 'required placeholder="Store space"')}
    ${box('start', 'Starts', '', 'type="date"')}${box('end', 'Ends', '', 'type="date"')}${box('notice', 'Last day to give renewal notice', 'from the lease', 'type="date"')}
    ${area('options', 'Renewal options', 'how many, how long')}${area('rent', 'Rent and increases')}${box('who', 'Landlord or property manager')}${box('phone', 'Phone', '', 'type="tel"')}${box('email', 'Email', '', 'type="email"')}${area('notes', 'Notes')}
    <div id="ask"></div><button class="go space">Save</button></form>${l.id ? `<button type="button" class="plain" id="flip">${l.removed ? 'Put back' : 'Remove'}</button>` : ''}`, () => again());
  const say = t => { $('#ask').innerHTML = `<p class="note" role="alert">${esc(t)}</p>`; };
  const save = async (set, said) => { try { await saveLease({ ...l, ...set }); again(said); } catch (e) { say(`Not saved. ${e.message}`); } };
  $('#lease').onsubmit = e => {
    e.preventDefault();
    const v = Object.fromEntries([...new FormData(e.target)].map(([k, x]) => [k, x.trim()]));
    if (!v.name) return say('Please type which lease this is.');
    if (v.start && v.end && v.end < v.start) return say('The lease ends before it starts.');
    if (v.notice && v.end && v.notice > v.end) return say('The notice day is after the lease ends.');
    save(v, 'Saved.');
  };
  if (l.id) $('#flip').onclick = () => save({ removed: !l.removed }, l.removed ? 'Put back.' : 'Removed. You can put it back below.');
}
