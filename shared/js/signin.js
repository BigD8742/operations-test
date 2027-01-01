// The sign-in form, for the app and for the closing page
import { esc } from './ui.js?v=71';
import { session } from './data.js?v=71';
// The eye in a password box, as in Backstock Manager: shows or hides what was typed. Starts hidden, and hides again on submit.
export const eye = '<button type="button" class="eye" aria-label="Show password" aria-pressed="false"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M3 16s5-9 13-9 13 9 13 9-5 9-13 9S3 16 3 16z"/><circle cx="16" cy="16" r="4"/><path class="slash" d="M6 27L26 5"/></svg></button>';
export function wireEye(input) {
  const b = input.parentElement.querySelector('.eye'), set = on => { input.type = on ? 'text' : 'password'; b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Hide password' : 'Show password'); };
  b.onpointerdown = e => e.preventDefault();   // keeps the keyboard open
  b.onclick = () => set(input.type === 'password'); return () => set(false);
}
export function signInForm(box, words, message, done) {
  box.innerHTML = `<form id="signin" class="signin"><p class="muted">${words}</p>
    <label class="field">Email<input type="email" id="email" autocomplete="username" autocapitalize="none" spellcheck="false" required></label>
    <div class="field"><label for="pw">Password</label><span class="pw"><input type="password" id="pw" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" required>${eye}</span></div>
    <div id="ask">${message ? `<p class="note" role="alert">${esc(message)}</p>` : ''}</div><button class="go" id="enter">Sign in</button></form>`;
  const q = s => box.querySelector(s), hide = wireEye(q('#pw'));
  q('#signin').onsubmit = async e => {
    e.preventDefault(); const b = q('#enter'); if (b.disabled) return; b.disabled = true; b.textContent = 'Signing in…'; hide(); q('#ask').innerHTML = '';
    try { await session.signIn(q('#email').value, q('#pw').value); await done(); }
    catch (x) { if (!b.isConnected) throw x; b.disabled = false; b.textContent = 'Sign in'; q('#ask').innerHTML = `<p class="note" role="alert">${esc(x.message)}</p>`; }
  };
}
