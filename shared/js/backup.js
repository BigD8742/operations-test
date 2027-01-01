// Backups, for admins (setup file ops-02). Works like Backstock Manager's: the free Supabase plan keeps none, so an admin saves one.
// Putting one back takes a step in Supabase on purpose.
import { $, esc, start, screenNo, today, dayOf } from './ui.js?v=69';
import { place, me, lastBackup, makeBackup, backupSaved, loadBackup } from './data.js?v=69';
const DUE = 3, ASK = 5, ENV = window.OPS_CONFIG?.env;   // a button on Home after 3 days, a pop-up after 5, as in Backstock Manager
const plural = (n, word) => `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`;
const daysSince = at => Math.round((Date.parse(today()) - Date.parse(dayOf(at))) / 864e5), ago = at => { const n = daysSince(at); return n < 1 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`; };
const dayTime = at => new Date(at).toLocaleString('en-US', { month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const closings = b => b.tables.ops_days.filter(d => d.kind === 'close' && !d.doc?.cleared).length;
const holds = b => `${plural(closings(b), 'closing')}, ${plural(b.tables.ops_counts.length, 'safe count')}`;
const apple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const problem = e => { if (e.signedOut) throw e; const words = e.status === 404 ? 'Backups are not set up in the database yet. Run setup file ops-02 in Supabase first.' : e.message; $('#ask').innerHTML = `<p class="note" role="alert">${esc(words)}</p>`; $('#ask').scrollIntoView({ block: 'center' }); };

// Only a reminder: without a signal, or before the setup file is run, it stays quiet
export async function backupDue(box, home) {
  const at = screenNo; let last; try { last = await lastBackup(); } catch (e) { if (e.signedOut) throw e; return; }
  if (at !== screenNo) return;
  if (last && Date.now() - new Date(last.at) < DUE * 864e5) { box.innerHTML = ''; return; }
  box.innerHTML = `<div class="rows"><button type="button" id="due"><span><b>Make a backup</b><small class="warn">${last ? `Last one ${ago(last.at)}` : 'None yet'}</small></span></button></div>`;
  $('#due').onclick = () => backups(home);
  if (!last || daysSince(last.at) >= ASK) popup(last, home);
}
// On Home only, so it never interrupts a count. "Not now" keeps it quiet for the rest of the day on this phone.
function popup(last, home) {
  const KEY = place('ops_backup_later'), now = `${today()} ${me.name}`; if (localStorage.getItem(KEY) === now || $('dialog')) return;
  const d = document.createElement('dialog'); d.className = 'popup'; d.setAttribute('aria-labelledby', 'popuptitle');
  d.innerHTML = `<h2 id="popuptitle">Time for a backup</h2><p>${last ? `The last backup was <b>${ago(last.at)}</b>, by ${esc(last.by)}.` : 'No backup has been made yet.'} If something goes wrong, anything entered since then could be lost. It takes about a minute.</p>
    <button type="button" class="go" id="popgo">Back up now</button><button type="button" class="act" id="poplater">Not now</button>`;
  const end = go => { if (!d.isConnected) return; d.remove(); if (go) backups(home); else localStorage.setItem(KEY, now); };   // at once: the browser's own close signal can come late
  document.body.append(d); d.onclose = () => end(false); d.querySelector('#popgo').onclick = () => end(true); d.querySelector('#poplater').onclick = () => end(false); d.showModal();
}
// The Share sheet on an iPhone, a normal download elsewhere. false: they closed the Share sheet.
async function handOver(file) {
  if (apple() && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; throw new Error('The file did not open. Please try again.'); } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true;
}
const busy = async (b, job) => { const at = screenNo; $('#ask').innerHTML = ''; b.disabled = true; try { await job(at); } catch (e) { if (e.signedOut) throw e; if (at === screenNo) problem(e); } finally { b.disabled = false; } };

export async function backups(back, said = '') {
  const at = start('Backups', `${said ? `<p class="note good" role="status">${esc(said)}</p>` : ''}<div id="last"><p class="muted">Loading…</p></div>
    <p>A backup is one file with everything in this app: closings, safe counts, targets, requests, events, notices, contacts, lease details and uploaded forms. Keep it in your OneDrive, and keep the last few. Don't share it: it has cash amounts, lease terms and staff addresses in it.</p>
    <div id="ask"></div><div id="step"><button type="button" class="go" id="make">Make a backup</button></div>
    <p class="muted">Passwords are not in it. Backstock Manager has its own backup, so make both.</p>
    <h2>If something went wrong</h2><button type="button" class="act" id="putback">Put a backup back</button>`, back);
  $('#putback').onclick = () => putBack(back);
  $('#make').onclick = e => busy(e.currentTarget, async () => {
    const b = { ...await makeBackup(), site: ENV }; if (at !== screenNo) return;
    const text = JSON.stringify(b), mb = text.length / 1e6, file = new File([text], `Operations ${ENV === 'live' ? '' : 'TEST '}backup ${today()}.json`, { type: 'application/json' });
    // Two taps on purpose: an iPhone only opens the Share sheet straight after a tap
    $('#step').innerHTML = `<p class="note good">Ready: ${holds(b)}, ${mb < 1 ? 'less than 1 MB' : `${Math.round(mb)} MB`}.</p><button type="button" class="go" id="keep">Save the file</button><div id="sure"></div>`;
    $('#keep').onclick = k => { const key = k.currentTarget; busy(key, async () => {
      if (!await handOver(file) || at !== screenNo) return;
      $('#sure').innerHTML = `<p>${apple() ? 'Pick <b>Save to Files</b>, then OneDrive.' : 'It is in your Downloads. Move it to your OneDrive.'} The file is called <b>${esc(file.name)}</b>.</p><button type="button" class="go" id="saved">Yes, it is saved</button>`;
      key.className = 'act'; key.textContent = 'Save it again';
      $('#saved').onclick = s => busy(s.currentTarget, async () => { await backupSaved(b.taken_at, closings(b)); if (at === screenNo) backups(back, 'Backup recorded. Thank you!'); });
    }); };
  });
  try {
    const last = await lastBackup(); if (at !== screenNo) return;
    $('#last').innerHTML = last ? `<div class="big"><b>Last backup: ${ago(last.at)}</b><small>${dayTime(last.at)} · ${plural(last.closings, 'closing')} · ${esc(last.by)}</small></div>` : '<p class="note ask">No backup has been made yet.</p>';
  } catch (e) { if (at !== screenNo && !e.signedOut) return; $('#last').innerHTML = ''; problem(e); }
}
function putBack(back) {
  const at = start('Put a backup back', `<p class="note ask">This is for when the app's numbers are badly wrong or lost. Everything goes back to the day of the backup, and anything entered since then is gone. To fix one day, use Correct this day on the closing page.</p>
    <label class="field">Choose the backup file<input type="file" id="file" accept=".json,application/json"></label><div id="ask"></div><div id="found"></div>`, () => backups(back));
  $('#file').onchange = async () => {
    $('#ask').innerHTML = $('#found').innerHTML = ''; let b;
    try { b = JSON.parse(await $('#file').files[0].text()); if (b.backup !== 'SE Operations' || !Array.isArray(b.tables?.ops_days) || !Array.isArray(b.tables?.ops_counts)) throw 0; }
    catch { if (at === screenNo) problem(new Error('That file is not an Operations backup. Look for one named "Operations backup" with a date.')); return; }
    if (at !== screenNo) return;
    $('#found').innerHTML = `<div class="big"><b>Backup from ${dayTime(b.taken_at)}</b><small>${holds(b)}</small></div>
      ${b.site && b.site !== ENV ? `<p class="note">This file is from the ${b.site === 'live' ? 'real' : 'TEST'} app, and this is the ${ENV === 'live' ? 'real' : 'TEST'} app.</p>` : ''}<button type="button" class="go" id="load">Get it ready</button><p class="muted">Nothing changes yet.</p>`;
    $('#load').onclick = e => busy(e.currentTarget, async () => {
      await loadBackup(b); if (at !== screenNo) return;
      $('#found').innerHTML = `<p class="note good">The backup is waiting. Nothing has changed yet.</p><p>To finish, on a computer:</p>
        <ol><li>Open Supabase and the <b>${ENV === 'live' ? 'live' : 'test'}</b> project.</li><li>Open <b>SQL Editor</b> and paste this line:<br><code>select public.ops_restore_backup();</code></li><li>Press <b>Run</b>. It should say <b>Done</b> and the date.</li><li>Close the app on every phone and laptop, and open it again.</li></ol>
        <p>Not sure? Stop here. Nothing happens until that line is run.</p>`;
    });
  };
}
