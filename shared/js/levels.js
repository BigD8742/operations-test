// Admins choose the managers and add the store laptops. Staff and admins themselves come from Backstock Manager's staff list.
import { $, esc, start, screenNo } from './ui.js?v=65';
import { getLevels, setManager, setLaptop } from './data.js?v=65';
export async function levels(back, said = '') {
  const at = start('Managers and laptops', '<p class="muted">Loading…</p>', back), { staff, laptops } = await getLevels();
  if (at !== screenNo) return;
  const word = { admin: 'Admin', manager: 'Manager', staff: 'Staff' }, again = words => levels(back, words);
  $('#main').innerHTML = `${said ? `<p class="note good" role="status">${esc(said)}</p>` : ''}<div id="ask"></div><h2 class="first">People</h2><p class="muted">New people and admins are added in Backstock Manager. Here you choose the managers.</p>
    ${staff.map(p => `<div class="big level"><b>${esc(p.name)}</b><small>${word[p.level]}</small>${p.level === 'admin' ? '' : `<div class="acts"><button type="button" class="act" data-person="${p.id}">${p.level === 'manager' ? 'Make staff' : 'Make manager'}</button></div>`}</div>`).join('')}
    <h2>Store laptops</h2><p class="muted">A laptop's login opens the closing page and nothing else.</p>
    ${laptops.map((l, i) => `<div class="big level"><b>${esc(l.name)}</b><small>${esc(l.email)}</small><div class="acts"><button type="button" class="act" data-laptop="${i}">Remove</button></div></div>`).join('') || '<p>None yet.</p>'}
    <form id="add"><h2>Add a laptop</h2><p class="muted">First make its login in Supabase: Authentication, Users, Add user. Then type the same email here.</p>
      <label class="field">Email of its login<input type="email" id="email" autocomplete="off" autocapitalize="none" required></label><label class="field">Name of the laptop<input id="lname" maxlength="40" autocomplete="off" placeholder="Front laptop" required></label><button class="go space">Add laptop</button></form>`;
  const act = async (work, words) => { try { await work(); again(words); } catch (e) { if (e.signedOut) throw e; $('#ask').innerHTML = `<p class="note" role="alert">${esc(e.message)}</p>`; $('#ask').scrollIntoView({ block: 'center' }); } };
  document.querySelectorAll('[data-person]').forEach(b => { const p = staff.find(x => String(x.id) === b.dataset.person), on = p.level !== 'manager'; b.onclick = () => act(() => setManager(p.id, on), `${p.name} is now ${on ? 'a manager' : 'staff'}.`); });
  document.querySelectorAll('[data-laptop]').forEach(b => { const l = laptops[b.dataset.laptop]; b.onclick = () => { if (b.textContent === 'Remove') { b.textContent = 'Really remove?'; return; } act(() => setLaptop(l.email, l.name, false), `${l.name} can no longer open the closing page.`); }; });
  $('#add').onsubmit = e => { e.preventDefault(); const name = $('#lname').value; act(() => setLaptop($('#email').value, name, true), `${name} is added.`); };
}
