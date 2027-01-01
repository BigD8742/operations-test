// Requests: supplies and maintenance in one place. Everyone sees what was already asked for.
import { $, esc, start, screenNo, day } from './ui.js?v=72';
import { me, getItems, saveItem, getRequests, saveRequest } from './data.js?v=72';
import { upkeep } from './upkeep.js?v=72';
import { orderList, itemList, waiting } from './supplies.js?v=72';

const KINDS = {
  supply: { name: 'Supplies', add: 'Ask for a supply', send: 'Send request', steps: ['Needed', 'Ordered', 'Received'], what: 'What do we need?', extra: ['amount', 'How many?'] },
  repair: { name: 'Maintenance', add: 'Report a problem', send: 'Send report', steps: ['New', 'Scheduled', 'Done'], what: 'What needs fixing?', extra: ['place', 'Where?'] }
};
const last = r => r.log.at(-1);
const isOpen = r => !r.removed && r.step < 2;
export const openRequests = async () => (await getRequests()).filter(isOpen);

const card = r => {
  const k = KINDS[r.kind], l = last(r), mine = me.admin || r.log[0].by === me.name;
  return `<article class="person"><h3>${esc(r.what)}</h3><p>${[r.urgent ? '<em class="tag bad">Urgent</em>' : '', `<em class="tag">${r.removed ? 'Removed' : k.steps[r.step]}</em>`].join(' ')}</p>
    ${r.extra ? `<p>${r.kind === 'supply' ? 'How many' : 'Where'}: ${esc(r.extra)}</p>` : ''}${r.plan ? `<p><b>${esc(r.plan)}</b></p>` : ''}${r.notes ? `<p class="muted">${esc(r.notes)}</p>` : ''}
    <p class="muted">Asked by ${esc(r.log[0].by)}, ${day(r.log[0].at)}${r.log.length > 1 ? `<br>${esc(l.did)} by ${esc(l.by)}, ${day(l.at)}` : ''}</p>
    <div class="acts${isOpen(r) ? ' two' : ''}">${isOpen(r) ? `<button type="button" class="act strong" data-next="${r.id}">${k.steps[r.step + 1]}</button>${r.step === 0 ? `<button type="button" class="act" data-finish="${r.id}">${k.steps[2]}</button>` : ''}<button type="button" class="act" data-edit="${r.id}">Edit</button>${mine ? `<button type="button" class="act" data-remove="${r.id}">Remove</button>` : ''}`
      : `<button type="button" class="act" data-undo="${r.id}">Open it again</button>`}</div></article>`;
};

// One screen, like the old app: ask at the top, what is still waiting right below
export async function requests(back, kind = 'supply', said = '') {
  const again = t => requests(back, kind, t), k = KINDS[kind], at = start('Requests', '<p class="muted">Loading…</p>', back);
  const [every, items] = await Promise.all([getRequests(), getItems()]);
  if (at !== screenNo) return;
  const tabs = `<div class="tabs">${Object.entries(KINDS).map(([id, x]) => { const n = every.filter(r => r.kind === id && isOpen(r)).length; return `<button type="button" data-kind="${id}" aria-pressed="${id === kind}">${x.name}${n ? ` (${n})` : ''}</button>`; }).join('')}<button type="button" data-kind="upkeep" aria-pressed="${kind === 'upkeep'}">Upkeep</button></div>`;
  const wireTabs = () => document.querySelectorAll('[data-kind]').forEach(b => { b.onclick = () => requests(back, b.dataset.kind); });
  if (kind === 'upkeep') return upkeep(tabs, wireTabs, at, again, said);
  const all = every.filter(r => r.kind === kind), open = all.filter(isOpen).sort((a, b) => b.urgent - a.urgent || a.step - b.step || a.id - b.id), closed = all.filter(r => !isOpen(r)).reverse().slice(0, 30);
  const toOrder = every.filter(r => waiting(r) && r.step === 0).length;
  $('#main').innerHTML = `${tabs}
    ${said ? `<p class="note good" role="status">${esc(said)}</p>` : ''}<section class="panel"><h2 class="first">${k.add}</h2>${formHtml(kind, items, open)}</section>
    <h2>Still waiting${open.length ? ` (${open.length})` : ''}</h2><div class="acts tight"><button type="button" class="act" id="refresh">Refresh</button>${kind === 'supply' ? `<button type="button" class="act${toOrder ? ' strong' : ''}" id="order">Order list${toOrder ? ` (${toOrder})` : ''}</button>` : ''}</div><div id="problem"></div>
    ${open.map(card).join('') || `<p class="muted">Nothing right now. ${kind === 'supply' ? 'What you ask for stays here until it arrives.' : 'What you report stays here until it is fixed.'}</p>`}
    ${closed.length ? `<details><summary>Finished and removed (${closed.length})</summary>${closed.map(card).join('')}</details>` : ''}
    ${kind === 'supply' && me.manager ? '<button type="button" class="plain" id="items">Supply items and stores</button>' : ''}`;
  wireTabs();
  wireForm(kind, items, open, null, what => again(`Sent: ${what}. It is on the list below.`));
  $('#refresh').onclick = () => again('Up to date.');
  if ($('#order')) $('#order').onclick = () => orderList(() => again());
  if ($('#items')) $('#items').onclick = () => itemList(() => again());
  const change = async (id, did, set) => { const y = scrollY; try { const r = all.find(x => x.id === Number(id)); await saveRequest({ ...r, ...set(r) }, did); await again(); scrollTo(0, y); } catch (e) { $('#problem').innerHTML = `<p class="note" role="alert">Not saved. ${esc(e.message)}</p>`; $('#problem').scrollIntoView({ block: 'center' }); } };
  const on = (name, work) => document.querySelectorAll(`[data-${name}]`).forEach(b => { b.onclick = () => work(b.dataset[name]); });
  on('next', id => { const r = all.find(x => x.id === Number(id)); if (kind === 'repair' && r.step === 0) return visit(r, () => again()); change(id, k.steps[r.step + 1], () => ({ step: r.step + 1 })); });
  on('finish', id => change(id, k.steps[2], () => ({ step: 2 })));
  on('remove', id => change(id, 'Removed', () => ({ removed: true })));
  on('undo', id => change(id, 'Opened again', r => ({ removed: false, step: r.removed ? r.step : 0, plan: r.removed ? r.plan : '' })));
  on('edit', id => { const r = all.find(x => x.id === Number(id)); start('Change request', formHtml(kind, items, open, r), () => again()); wireForm(kind, items, open, r, () => again('Changed.')); });
}

// The same form asks for something new (no r) and changes what was asked (r)
function formHtml(kind, items, open, r) {
  const k = KINDS[kind], asked = new Set(open.filter(x => x !== r).map(x => x.item)), other = r && !r.item;
  const what = `<label class="field"${kind === 'supply' ? ' id="typed" hidden' : ''}>${k.what}<input name="what" maxlength="120" autocomplete="off" value="${esc(other || kind === 'repair' ? r?.what : '')}"></label>`;
  return `<form id="new">${kind === 'supply' ? `<label class="field">Item<select id="pick"><option value="">Pick an item</option>${items.filter(i => i.active || i.id === r?.item).map(i => `<option value="${i.id}"${i.id === r?.item ? ' selected' : ''}>${esc(i.name)}${asked.has(i.id) ? ' (already asked for)' : ''}</option>`).join('')}<option value="other"${other ? ' selected' : ''}>Something else (type it)</option>${me.manager ? '<option value="add">+ Add a new item</option>' : ''}</select></label><div id="about"></div>
    ${me.manager ? '<div id="adding" class="panel" hidden><label class="field first">New item<input name="newname" maxlength="120" autocomplete="off"></label><label class="field">Details <small>size, color, item number</small><input name="newnotes" maxlength="120" autocomplete="off"></label><button type="button" class="act" id="additem">Add to the list</button></div>' : ''}` : ''}${what}
    <label class="field">${k.extra[1]} <small>(if it helps)</small><input name="extra" maxlength="60" autocomplete="off" value="${esc(r?.extra)}"></label>
    <label class="field">Notes <small>(optional)</small><textarea name="notes" rows="2" maxlength="500">${esc(r?.notes)}</textarea></label>
    <label class="check"><input type="checkbox" name="urgent"${r?.urgent ? ' checked' : ''}> <span>Urgent${kind === 'repair' ? '<small>For danger or flooding, call too. See Contacts</small>' : ''}</span></label><div id="ask"></div><button class="go">${r ? 'Save' : k.send}</button></form>`;
}
function wireForm(kind, items, open, r, done) {
  const f = $('#new'), pick = $('#pick'), itemOf = () => items.find(i => i.id === Number(pick?.value));
  const say = t => { $('#ask').innerHTML = `<p class="note" role="alert">${esc(t)}</p>`; };
  if (pick) {
    const show = () => {
      const i = itemOf(), already = i && open.find(x => x !== r && x.item === i.id);
      $('#typed').hidden = pick.value !== 'other'; if ($('#adding')) $('#adding').hidden = pick.value !== 'add'; $('#ask').innerHTML = '';
      $('#about').innerHTML = `${i?.notes ? `<p class="muted">${esc(i.notes)}</p>` : ''}${already ? `<p class="note ask">Already ${already.step ? 'ordered' : 'asked for'} on ${day(already.log.at(-1).at)}${already.extra ? ` (${esc(already.extra)})` : ''}. Only send this if you need more.</p>` : ''}`;
    };
    pick.onchange = () => { show(); if (pick.value === 'other') f.elements.what.focus(); if (pick.value === 'add') f.elements.newname.focus(); }; show();
    if ($('#additem')) { $('#additem').onclick = async () => { const b = $('#additem'); if (b.disabled) return; b.disabled = true; try { if (await addItem()) show(); } catch (e) { say(`Not saved. ${e.message}`); } finally { b.disabled = false; } };
      f.elements.newname.onkeydown = f.elements.newnotes.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#additem').click(); } }; }
  }
  // Managers and admins: a new item goes on the supply list and is picked for this request. Store and link can follow later. One that is already there is picked, or put back on the list.
  async function addItem() {
    const name = f.elements.newname.value.trim(), notes = f.elements.newnotes.value.trim(); if (!name) { say('Please type the new item.'); return null; }
    const there = items.find(i => i.name.toLowerCase() === name.toLowerCase()), saved = there?.active ? there : await saveItem({ ...(there ?? { name, source: '', link: '', lead: '', notes: '' }), ...(notes ? { notes } : {}), active: true });
    if (there) items[items.indexOf(there)] = saved; else items.push(saved);
    if (![...pick.options].some(o => o.value === String(saved.id))) { const o = new Option(saved.name, saved.id); pick.insertBefore(o, pick.querySelector('[value=other]')); }
    pick.value = String(saved.id); f.elements.newname.value = f.elements.newnotes.value = ''; return saved;
  }
  f.onsubmit = async e => {
    e.preventDefault();
    const go = f.querySelector('.go'); if (go.disabled) return;
    if (pick?.value === 'add') { go.disabled = true; try { if (!await addItem()) return; } catch (err) { return say(`Not saved. ${err.message}`); } finally { go.disabled = false; } }
    const v = new FormData(f), item = itemOf(), what = item ? item.name : pick && pick.value !== 'other' ? '' : v.get('what').trim();
    if (!what) return say(pick && !pick.value ? 'Please pick an item first.' : kind === 'supply' ? 'Please type what we need.' : 'Please type what needs fixing.');
    go.disabled = true;
    try { await saveRequest({ ...(r ?? { kind, step: 0 }), what, item: item?.id ?? null, extra: v.get('extra').trim(), notes: v.get('notes').trim(), urgent: v.has('urgent') }, r ? 'Changed' : 'Asked'); done(what); }
    catch (err) { go.disabled = false; say(`Not saved. ${err.message}`); }
  };
}
function visit(r, back) {
  start('Scheduled', `<form id="when"><p class="muted">${esc(r.what)}</p><label class="field">Who is coming, and when?<input name="plan" maxlength="120" required autocomplete="off" placeholder="HVAC company, Tuesday at 9"></label><div id="ask"></div><button class="go space">Save</button></form>`, back);
  $('#when').onsubmit = async e => { e.preventDefault(); try { await saveRequest({ ...r, step: 1, plan: new FormData(e.target).get('plan').trim() }, 'Scheduled'); back(); } catch (err) { $('#ask').innerHTML = `<p class="note" role="alert">Not saved. ${esc(err.message)}</p>`; } };
}
