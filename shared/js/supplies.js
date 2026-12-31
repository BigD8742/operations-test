// The supply items, where to buy them, and the order list.
import { $, esc, start, screenNo, day, webLink, reach } from './ui.js?v=63';
import { me, getItems, saveItem, getRequests, saveRequest, getPeople } from './data.js?v=63';

const NOWHERE = 'Store not set';
export const waiting = r => r.kind === 'supply' && !r.removed && r.step < 2;
const failed = (e, what) => { $('#ask').innerHTML = `<p class="note" role="alert">${what}. ${esc(e.message)}</p>`; };

// What still has to be ordered, by store: stores with something urgent first, and urgent first within a store
export async function orderList(back) {
  const again = () => orderList(back), at = start('Order list', '<p class="muted">Loading…</p>', back);
  const [items, all, suppliers] = await Promise.all([getItems(), getRequests(), getPeople(['supplier'])]);
  if (at !== screenNo) return;
  const need = all.filter(r => waiting(r) && r.step === 0).map(r => ({ r, i: items.find(x => x.id === r.item) ?? {} })).sort((a, b) => b.r.urgent - a.r.urgent || a.r.id - b.r.id);
  const rush = s => need.some(n => n.r.urgent && (n.i.source || NOWHERE) === s);
  const stores = [...new Set(need.map(n => n.i.source || NOWHERE))].sort((a, b) => rush(b) - rush(a) || (a === NOWHERE) - (b === NOWHERE) || a.localeCompare(b));
  const about = s => { const p = suppliers.find(x => x.active && x.name.toLowerCase() === s.toLowerCase()), b = p && reach(p); return b ? `<div class="acts tight">${b}</div>${p.notes ? `<p class="muted">${esc(p.notes)}</p>` : ''}` : ''; };
  const of = s => need.filter(n => (n.i.source || NOWHERE) === s);
  $('#main').innerHTML = `<div id="ask"></div>${need.length ? '' : '<p class="muted">Nothing to order.</p>'}${stores.map((s, n) => `<h2>${esc(s)}</h2>${about(s)}${of(s).map(({ r, i }) => `<article class="person"><h3>${esc(r.what)}</h3>
      <p>${r.urgent ? '<em class="tag bad">Urgent</em> ' : ''}${r.extra ? `How many: <b>${esc(r.extra)}</b>` : 'How many: not said'}</p>
      ${i.notes ? `<p><b>${esc(i.notes)}</b></p>` : ''}${[r.notes, i.lead && `Takes ${i.lead}`, `Asked by ${r.log[0].by}, ${day(r.log[0].at)}`].filter(Boolean).map(t => `<p class="muted">${esc(t)}</p>`).join('')}
      <div class="acts"><button type="button" class="act strong" data-ordered="${r.id}">Ordered</button>${i.link ? `<a class="act" href="${esc(i.link)}" target="_blank" rel="noopener noreferrer">Buy online</a>` : ''}${me.manager && !i.id ? `<button type="button" class="act" data-new="${r.id}">Add to the list</button>` : ''}</div></article>`).join('')}
      ${of(s).length > 1 ? `<button type="button" class="plain" data-store="${n}">All ${of(s).length} ordered</button>` : ''}`).join('')}
    ${need.length ? '<button type="button" class="plain" id="copy">Copy the list as text</button><p id="copied" class="muted" role="status"></p>' : ''}`;
  const ordered = async list => { try { for (const { r } of list) await saveRequest({ ...r, step: 1 }, 'Ordered'); again(); } catch (e) { failed(e, 'Not saved'); } };
  document.querySelectorAll('[data-ordered]').forEach(b => { b.onclick = () => ordered(need.filter(n => n.r.id === Number(b.dataset.ordered))); });
  document.querySelectorAll('[data-store]').forEach(b => { b.onclick = () => ordered(of(stores[b.dataset.store])); });
  // Typed by staff because it wasn't on the list: put it there, and give this request its store and details
  document.querySelectorAll('[data-new]').forEach(b => { b.onclick = () => { const { r } = need.find(n => n.r.id === Number(b.dataset.new)); edit({ active: true, name: r.what }, items, suppliers, again, saved => saveRequest({ ...r, what: saved.name, item: saved.id }, 'Put on the supply list')); }; });
  if (need.length) $('#copy').onclick = async () => {
    const text = ['Style Encore: supplies to order', ...stores.flatMap(s => ['', s.toUpperCase(), ...of(s).map(({ r, i }) => `- ${r.urgent ? 'URGENT: ' : ''}${r.what}${i.notes ? ` [${i.notes}]` : ''}${r.extra ? `, ${r.extra}` : ''}${r.notes ? ` (${r.notes})` : ''}${i.link ? ` ${i.link}` : ''}`)])].join('\n');
    try { await navigator.clipboard.writeText(text); $('#copied').textContent = 'Copied. Paste it in a message or email.'; } catch { $('#copied').textContent = 'This phone did not allow copying.'; }
  };
}

// Managers and admins: the items and where to buy them
export async function itemList(back) {
  const again = () => itemList(back), at = start('Supply items', '<p class="muted">Loading…</p>', back);
  const [items, suppliers] = await Promise.all([getItems(), getPeople(['supplier'])]);
  if (at !== screenNo) return;
  const row = i => `<button type="button" data-item="${i.id}"><span><b>${esc(i.name)}</b>${i.notes ? `<small>${esc(i.notes)}</small>` : ''}<small>${esc([i.source || NOWHERE, i.lead].filter(Boolean).join(' · '))}</small></span></button>`, gone = items.filter(i => !i.active);
  $('#main').innerHTML = `<button type="button" class="go" id="add">+ Add an item</button><div class="rows picks space">${items.filter(i => i.active).map(row).join('')}</div>${gone.length ? `<details><summary>Taken off the list (${gone.length})</summary><div class="rows picks">${gone.map(row).join('')}</div></details>` : ''}`;
  $('#add').onclick = () => edit({ active: true }, items, suppliers, again);
  document.querySelectorAll('[data-item]').forEach(b => { b.onclick = () => edit(items.find(i => i.id === Number(b.dataset.item)), items, suppliers, again); });
}
function edit(i, items, suppliers, back, after) {
  const choices = (id, list) => `<datalist id="${id}">${[...new Set(list)].map(s => `<option value="${esc(s)}">`).join('')}</datalist>`;
  const field = (name, label, hint = '', more = '') => `<label class="field">${label}${hint ? ` <small>${hint}</small>` : ''}<input name="${name}" maxlength="${name === 'link' ? 1000 : 120}" autocomplete="off" value="${esc(i[name])}" ${more}></label>`;
  start(i.id ? 'Edit item' : 'Add item', `<form id="item">${field('name', 'Item', '', 'required')}${field('notes', 'Details', 'size, color, item number', 'placeholder="Printer tape: width and color"')}${field('source', 'Where to buy', 'same name as in Contacts', 'list="sources"')}${field('link', 'Web link', '(if there is one)', 'inputmode="url" autocapitalize="off"')}${field('lead', 'How long it takes', '', 'list="leads"')}
    ${choices('sources', [...suppliers.filter(p => p.active).map(p => p.name), ...items.map(x => x.source).filter(Boolean)])}${choices('leads', ['Same day', '1 to 3 days', '1 week', '2 weeks or more'])}
    <div id="ask"></div><button class="go space">Save</button>${i.id ? `<button type="button" class="plain" id="flip">${i.active ? 'Take off the list' : 'Put back on the list'}</button>` : ''}</form>`, back);
  const save = async set => { try { const saved = await saveItem({ ...i, ...set }); await after?.(saved); back(); } catch (e) { failed(e, 'Not saved'); } };
  $('#item').onsubmit = e => {
    e.preventDefault();
    const v = Object.fromEntries([...new FormData(e.target)].map(([k, x]) => [k, x.trim()])), link = webLink(v.link);
    if (!v.name) return;
    if (link === null) return failed({ message: 'Please copy it from the store page, or leave it empty.' }, "That web link doesn't look right");
    if (items.some(x => x.id !== i.id && x.name.toLowerCase() === v.name.toLowerCase())) return failed({ message: 'Look under Taken off the list if you do not see it.' }, 'This item already exists');
    save({ ...v, link });
  };
  if (i.id) $('#flip').onclick = () => save({ active: !i.active });
}
