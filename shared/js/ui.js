// Small helpers every screen uses
export const $ = s => document.querySelector(s);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export let screenNo = 0;   // goes up with every screen, so a slow answer never draws over a newer one
// A screen that shows what others saved says how to look again. It happens when somebody comes back to the app, and every minute while it is open.
let renew = null, looked = 0;
export const keepFresh = f => { renew = f; looked = Date.now(); };
const lookAgain = () => { if (renew && !document.hidden && Date.now() - looked > 1500) { looked = Date.now(); Promise.resolve(renew()).catch(e => { if (e.signedOut) throw e; }); } };   // no connection: the next look tries again
addEventListener('focus', lookAgain); document.addEventListener('visibilitychange', lookAgain); setInterval(lookAgain, 60000);
export function start(title, html, back) {
  renew = null;
  $('#trouble')?.remove();
  $('#top').innerHTML = `${back ? '<button type="button" id="back">‹ Back</button>' : ''}<h1>${esc(title)}</h1>`;
  if (back) $('#back').onclick = back;
  $('#main').innerHTML = html;
  scrollTo(0, 0);
  return ++screenNo;
}
// The date here in the store (never UTC, which is already tomorrow in the evening), as 2026-12-26
export const dayOf = at => { const d = new Date(at); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const today = (plus = 0) => { const d = new Date(); d.setDate(d.getDate() + plus); return dayOf(d); };
// The same day some months later; the 31st becomes the last day of a shorter month
export const plusMonths = (date, n) => { const [y, m, d] = date.split('-').map(Number), last = new Date(y, m + n, 0).getDate(); return dayOf(new Date(y, m - 1 + n, Math.min(d, last), 12)); };
// 2026-12-26 as Sat, Dec 26, with the year when it is another one
export const full = d => new Date(`${d}T12:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', ...(d.slice(0, 4) === today().slice(0, 4) ? {} : { year: 'numeric' }) });
export const day = at => new Date(at).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
// Only web links open, and "amazon.com/x" without https:// works too. Anything else gives null.
export function webLink(text) {
  const t = text.trim(); if (!t) return '';
  try { const u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') && !/\s/.test(t) ? u.href : null; } catch { return null; }
}
// Call, Text, Email, Website and Map buttons for whatever a contact has
const tel = p => { const [main, ext] = p.split(/\s*(?:ext\.?|x)\s*/i), n = main.replace(/[^\d+]/g, ''); return n + (ext ? `,${ext.replace(/\D/g, '')}` : ''); };
export const reach = p => {
  const b = (href, word, more = '') => `<a class="act" href="${esc(href)}"${more}>${word}</a>`;
  return `${p.phone ? b(`tel:${tel(p.phone)}`, 'Call').replace('"act"', '"act strong"') : ''}${p.phone && (p.kind === 'owner' || p.kind === 'employee') ? b(`sms:${tel(p.phone).split(',')[0]}`, 'Text') : ''}${p.email ? b(`mailto:${encodeURIComponent(p.email).replace('%40', '@')}`, 'Email') : ''}${p.web ? b(p.web, 'Website', ' target="_blank" rel="noopener noreferrer"') : ''}${p.address ? b(`https://maps.apple.com/?q=${encodeURIComponent(p.address)}`, 'Map') : ''}`;
};

// A list of number boxes: Enter or the down arrow goes to the next one, never saves; after the last box it goes to the Save button. Shift+Enter or the up arrow goes back.
export function goDown(inputs, save) {
  inputs.forEach(i => {
    i.onfocus = () => i.select();
    i.onkeydown = e => {
      const back = e.key === 'ArrowUp' || (e.key === 'Enter' && e.shiftKey); if (!back && e.key !== 'Enter' && e.key !== 'ArrowDown') return;
      e.preventDefault(); const seen = inputs.filter(x => x.offsetParent), n = seen.indexOf(i) + (back ? -1 : 1);
      (n < 0 ? i : seen[n] ?? save).focus();
    };
  });
}
// Saving targets keeps the screen open and says so; Back is the person's own choice. Typing after that says it isn't saved yet.
export const savedNote = words => { $('#ask').innerHTML = `<p class="note good" role="status">✓ Saved ${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}. ${words}</p>`; $('#ask').scrollIntoView({ block: 'center' }); };
export const unsavedNote = () => { $('#ask').innerHTML = '<p class="note ask" role="status">Not saved yet. Press Save.</p>'; };
export const apple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
// The Share sheet on an iPhone, a normal download elsewhere. false: they closed the Share sheet.
export async function handOver(file) {
  if (apple() && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; throw new Error('The file did not open. Please try again.'); } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
}
