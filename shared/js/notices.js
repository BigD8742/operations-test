// The notice board, like the old app: post at the top, notices below, newest first. What is current also shows on Home.
// Every notice has a last day and then goes to Older notices. Buying notes ("be selective with maxi dresses") are for managers and admins to write.
import { $, esc, start, screenNo, today, day } from './ui.js?v=73';
import { me, getNotices, saveNotice } from './data.js?v=73';

const current = n => !n.removed && n.until >= today();
const newest = (a, b) => b.id - a.id;
const time = at => (at ? ` · ${new Date(at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}` : '');
const post = (n, more = '') => `<div class="notice${n.buying ? ' buying' : ''}">${n.buying ? '<em class="tag">Buying</em>' : ''}<p>${esc(n.text)}</p>${more}</div>`;

export async function showNotices(box) {
  const now = (await getNotices()).filter(current).sort((a, b) => !!a.buying - !!b.buying || newest(a, b));
  if (box.isConnected) box.innerHTML = now.map(n => post(n, `<small>${esc(n.by)}${time(n.at)}</small>`)).join('');
}

export async function board(back, said = '') {
  const again = t => board(back, t), at = start('Notice board', '<p class="muted">Loading…</p>', back);
  const all = (await getNotices()).filter(n => !n.removed).sort(newest);
  if (at !== screenNo) return;
  const now = all.filter(current), old = all.filter(n => !current(n)).slice(0, 30);
  const card = n => post(n, `<small>${esc(n.by)}${time(n.at)}${n.edited ? ` · edited ${day(n.edited)}` : ''}<br>${current(n) ? 'Shows until' : 'Ended'} ${day(`${n.until}T12:00`)}</small>${me.manager || n.by === me.name ? `<div class="acts"><button type="button" class="act" data-edit="${n.id}">Edit</button><button type="button" class="act" data-delete="${n.id}">Delete</button></div>` : ''}`);
  $('#main').innerHTML = `${said ? `<p class="note good" role="status">${esc(said)}</p>` : ''}<section class="panel"><h2 class="first">Post a notice</h2>${formHtml({})}</section>
    <h2>Notices${now.length ? ` (${now.length})` : ''}</h2><div class="acts tight"><button type="button" class="act" id="refresh">Refresh</button></div><div id="problem"></div>
    ${now.map(card).join('') || '<p class="muted">No notices right now.</p>'}${old.length ? `<details><summary>Older notices (${old.length})</summary>${old.map(card).join('')}</details>` : ''}`;
  wireForm({}, () => again('Posted. Everyone sees it on Home.'));
  $('#refresh').onclick = () => again('Up to date.');
  const of = b => all.find(n => n.id === Number(b.dataset.edit ?? b.dataset.delete));
  document.querySelectorAll('[data-edit]').forEach(b => { b.onclick = () => { const n = of(b); start('Change notice', formHtml(n), () => again()); wireForm(n, () => again('Changed.')); }; });
  document.querySelectorAll('[data-delete]').forEach(b => { b.onclick = async () => {
    if (b.textContent === 'Delete') { b.textContent = 'Really delete?'; b.classList.add('danger'); setTimeout(() => { if (b.isConnected) { b.textContent = 'Delete'; b.classList.remove('danger'); } }, 4000); return; }
    try { await saveNotice({ ...of(b), removed: true }); again('Deleted.'); } catch (e) { $('#problem').innerHTML = `<p class="note" role="alert">Not deleted. ${esc(e.message)}</p>`; }
  }; });
}

const formHtml = n => `<form id="notice">${me.manager ? `<fieldset class="kinds"><legend>What kind?</legend><label><input type="radio" name="kind" value=""${n.buying ? '' : ' checked'}><span>General</span></label><label><input type="radio" name="kind" value="buying"${n.buying ? ' checked' : ''}><span>Buying</span></label></fieldset>` : ''}
  <label class="field">Message<textarea name="text" rows="3" maxlength="500">${esc(n.text)}</textarea></label>
  <label class="field">Last day to show it<input type="date" name="until" value="${n.until ?? today(7)}" required></label><div id="ask"></div><button class="go space">${n.id ? 'Save' : 'Post notice'}</button></form>`;
function wireForm(n, done) {
  // An example for each kind; a buying note usually stays up longer
  const f = $('#notice'), text = $('[name=text]'), until = $('[name=until]'), kind = () => $('[name=kind]:checked')?.value === 'buying'; let touched = !!n.id;
  until.onchange = () => { touched = true; };
  const hint = () => { text.placeholder = kind() ? 'Please be very selective with maxi dresses. We have plenty of bins.' : 'HVAC visit Tuesday at 9. Please keep the back hall clear.'; if (!touched) until.value = today(kind() ? 30 : 7); };
  document.querySelectorAll('[name=kind]').forEach(r => { r.onchange = hint; }); hint();
  const say = t => { $('#ask').innerHTML = `<p class="note" role="alert">${esc(t)}</p>`; };
  f.onsubmit = async e => {
    e.preventDefault();
    const go = f.querySelector('.go'), message = text.value.trim();
    if (!message) return say('Please type a message.');
    if (until.value < today()) return say('The last day has already passed.');
    if (go.disabled) return;
    go.disabled = true;
    try { await saveNotice({ ...n, text: message, until: until.value, buying: kind() }); done(); } catch (err) { go.disabled = false; say(`Not saved. ${err.message}`); }
  };
}
