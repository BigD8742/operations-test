// Contacts, for everyone. Managers and admins add and change them; only admins see the notes about employees, and contacts marked "Admins only".
import { $, esc, start, screenNo, reach, webLink } from './ui.js?v=72';
import { me, getPeople, savePerson, getEmergency } from './data.js?v=72';

const GROUPS = { emergency: 'Emergency', owner: 'Owners', service: 'Store contacts', supplier: 'Suppliers', employee: 'Employees' };
// what each kind of person has: [field, label, keyboard, hint]
const FIELDS = {
  emergency: [['name', 'Name'], ['about', 'When to call'], ['phone', 'Phone', 'tel'], ['notes', 'Notes']],
  owner: [['name', 'Name'], ['about', 'When to call'], ['phone', 'Phone', 'tel'], ['email', 'Email', 'email'], ['notes', 'Notes']],
  service: [['name', 'Name', '', 'For example: internet provider'], ['about', 'What to call them about'], ['phone', 'Phone', 'tel'], ['email', 'Email', 'email'], ['hours', 'Hours'], ['notes', 'Notes', '', 'No passwords or PINs']],
  supplier: [['name', 'Name'], ['about', 'What we buy there'], ['phone', 'Phone', 'tel'], ['email', 'Email', 'email'], ['web', 'Website'], ['hours', 'Hours'], ['notes', 'Notes', '', 'Sales rep, order minimum. No passwords']],
  employee: [['name', 'Name'], ['phone', 'Phone', 'tel'], ['email', 'Email', 'email'], ['address', 'Address'], ['notes', 'Notes', '', 'Only admins see these']]
};
const card = p => `<article class="person${p.kind === 'emergency' ? ' urgent' : ''}"><h3>${esc(p.name)}</h3>${p.private ? '<p><em class="tag">Admins only</em></p>' : ''}${p.about ? `<p>${esc(p.about)}</p>` : ''}
  ${[p.phone, p.email, p.address, p.hours, p.notes].filter(Boolean).map(t => `<p class="muted">${esc(t)}</p>`).join('')}
  <div class="acts">${reach(p)}
  ${me.manager ? `<button type="button" class="act" data-edit="${p.id}">Edit</button>` : ''}</div></article>`;

// From the sign-in screen: the emergency numbers open for anyone
export async function emergency(back) {
  const at = start('Emergency numbers', '<p class="muted">Loading…</p>', back); let all;
  try { all = await getEmergency(); } catch { if (at === screenNo) $('#main').innerHTML = '<p class="note" role="alert">The list could not be loaded. In an emergency, call 911.</p><div class="acts"><a class="act strong" href="tel:911">Call 911</a></div>'; return; }
  if (at === screenNo) $('#main').innerHTML = all.map(card).join('') || '<div class="acts"><a class="act strong" href="tel:911">Call 911</a></div>';
}
export async function contacts(back) {
  const again = () => contacts(back), at = start('Contacts', '<p class="muted">Loading…</p>', back);
  const all = await getPeople(['emergency', 'owner', 'service', 'supplier']);
  if (at !== screenNo) return;
  list(all, ['emergency', 'owner', 'service', 'supplier'], again, `<div class="rows"><button type="button" id="employees"><span><b>Employees</b><small>Phone, email and address</small></span></button></div>`);
  $('#employees').onclick = () => employees(again);
}
async function employees(back) {
  const at = start('Employees', '<p class="muted">Loading…</p>', back);
  const all = await getPeople(['employee']);
  if (at === screenNo) list(all, ['employee'], () => employees(back), me.manager ? '<p class="note ask">Everyone on staff sees name, phone, email and address. Only admins see the notes.</p>' : '');
}

function list(all, kinds, again, top) {
  $('#main').innerHTML = `${top}<label class="field">Search<input type="search" id="find" autocomplete="off"></label><div id="found"></div>
    ${me.manager ? kinds.map(k => `<button type="button" class="plain" data-add="${k}">+ Add ${{ emergency: 'an emergency number', owner: 'an owner', service: 'a store contact', supplier: 'a supplier', employee: 'an employee' }[k]}</button>`).join('') : ''}`;
  const show = () => {
    const words = $('#find').value.toLowerCase().split(/\s+/).filter(Boolean);
    const hits = all.filter(p => words.every(w => Object.values(p).join(' ').toLowerCase().includes(w)));
    const now = hits.filter(p => p.active), gone = me.manager ? hits.filter(p => !p.active) : [];
    $('#found').innerHTML = (now.length ? kinds.map(k => [k, now.filter(p => p.kind === k)]).filter(([, l]) => l.length).map(([k, l]) => `<h2>${GROUPS[k]}</h2>${l.map(card).join('')}`).join('') : `<p class="muted">${words.length ? 'Nothing found.' : 'Nobody here yet.'}</p>`)
      + (gone.length ? `<details><summary>Removed (${gone.length})</summary>${gone.map(card).join('')}</details>` : '');
    document.querySelectorAll('[data-edit]').forEach(b => { b.onclick = () => edit(all.find(p => p.id === Number(b.dataset.edit)), again); });
  };
  $('#find').oninput = show; show();
  document.querySelectorAll('[data-add]').forEach(b => { b.onclick = () => edit({ kind: b.dataset.add, active: true }, again); });
}

function edit(p, back) {
  start(p.id ? 'Edit' : `Add ${{ employee: 'employee', supplier: 'supplier' }[p.kind] ?? 'contact'}`, `<form id="person">${FIELDS[p.kind].filter(([f]) => me.admin || p.kind !== 'employee' || f !== 'notes').map(([f, label, kind, hint]) =>
    `<label class="field">${label}${hint ? ` <small>${hint}</small>` : ''}${f === 'notes' || f === 'address' ? `<textarea name="${f}" rows="2" maxlength="500">${esc(p[f])}</textarea>` : `<input name="${f}" type="${kind || 'text'}" maxlength="120" autocomplete="off" value="${esc(p[f])}"${f === 'name' ? ' required' : ''}>`}</label>`).join('')}
    ${me.admin && p.kind !== 'emergency' ? `<label class="check"><input type="checkbox" name="private"${p.private ? ' checked' : ''}> <span>Admins only<small>Staff and managers will not see this contact</small></span></label>` : ''}
    <div id="ask"></div><button class="go space">Save</button>${p.id ? `<button type="button" class="plain" id="flip">${p.active ? (p.kind === 'employee' ? 'No longer works here' : 'Remove from the list') : 'Put back on the list'}</button>` : ''}</form>`, back);
  const save = async changes => { try { await savePerson({ ...p, ...changes }); back(); } catch (e) { $('#ask').innerHTML = `<p class="note" role="alert">Not saved. ${esc(e.message)}</p>`; } };
  $('#person').onsubmit = e => { 
    e.preventDefault();
    const v = Object.fromEntries([...new FormData(e.target)].map(([k, x]) => [k, x.trim()]));
    if ($('[name=private]')) v.private = $('[name=private]').checked;
    if ('web' in v) { v.web = webLink(v.web); if (v.web === null) { $('#ask').innerHTML = `<p class="note" role="alert">That website doesn't look right. Please copy it again, or leave it empty.</p>`; return; } }
    save(v);
  };
  if (p.id) $('#flip').onclick = () => save({ active: !p.active });
}
