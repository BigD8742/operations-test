// Talks to Supabase: signing in, staying signed in, and calling the ops_ functions. Made after Backstock Manager's api.js. No outside libraries.
const NO_LINE = 'No connection. Check the internet and try again.', PAUSED = 'The database is paused. An admin needs to open the project in Supabase and press Resume project.';
export function supabaseApi({ supabaseUrl, publishableKey }, KEY) {
  const stored = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
  let session = stored(), refreshing = null;
  const keep = s => { session = s; try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); } catch { /* private mode */ } };
  const out = words => Object.assign(new Error(words), { signedOut: true });

  async function send(path, { body, token, last = false, slow = false } = {}) {   // last: may be sent while the page is closing. The browser allows that for small ones only. slow: a big file gets more time
    const text = body === undefined ? undefined : JSON.stringify(body); let r;
    try {
      r = await fetch(supabaseUrl + path, { method: 'POST', body: text, keepalive: last && (text?.length ?? 0) < 20000, signal: AbortSignal.timeout?.(slow ? 120000 : 25000),
        headers: { apikey: publishableKey, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
    } catch { throw Object.assign(new Error(NO_LINE), { offline: true }); }
    if (r.status === 540) throw Object.assign(new Error(PAUSED), { offline: true });
    const answer = await r.text().catch(() => ''); let data = null; try { data = answer ? JSON.parse(answer) : null; } catch { /* not JSON */ }
    if (!r.ok) throw Object.assign(new Error(data?.message || data?.msg || data?.error_description || `Something went wrong (${r.status}).`), { status: r.status, offline: r.status >= 500 || r.status === 429 });
    return data;
  }
  const pass = d => ({ access_token: d.access_token, refresh_token: d.refresh_token, expires_at: Date.now() + d.expires_in * 1000 });
  const enter = (email, password) => send('/auth/v1/token?grant_type=password', { body: { email: email.trim().toLowerCase(), password } }).catch(e => { throw e.status === 400 ? new Error('That email and password don\'t match.') : e; });
  const leave = token => send('/auth/v1/logout?scope=local', { token }).catch(() => {});

  // A fresh pass when the old one is about to run out. Read from the browser first: another tab may have renewed it already, and a used one can't be used twice.
  async function token() {
    session = stored() ?? session;
    if (!session) throw out('Please sign in.');
    if (session.expires_at - Date.now() > 60000) return session.access_token;
    refreshing ||= send('/auth/v1/token?grant_type=refresh_token', { body: { refresh_token: session.refresh_token } }).then(d => keep(pass(d)))
      .catch(e => { if (e.offline) throw e; keep(null); throw out('Please sign in again.'); })   // a bad signal must not sign anyone out
      .finally(() => { refreshing = null; });
    await refreshing; return session.access_token;
  }
  const rpc = (f, args, opts) => send(`/rest/v1/rpc/${f}`, { body: args ?? {}, ...opts });
  return {
    signedIn: () => !!(session = stored()),
    signIn: async (email, password) => keep(pass(await enter(email, password))),
    signOut: async () => { const t = session?.access_token; keep(null); if (t) await leave(t); },
    async run(f, args, opts) {
      try { return await rpc(f, args, { ...opts, token: await token() }); }
      catch (e) { if (e.status !== 401 || !session) throw e; keep({ ...session, expires_at: 0 }); return rpc(f, args, { ...opts, token: await token() }); }   // the pass was refused: renew it once
    },
    open: (f, args) => rpc(f, args),   // without signing in: the emergency numbers only
    // Somebody signs in for one job. Their pass is never kept on this laptop.
    async once(email, password, job) { const p = pass(await enter(email, password)); try { return await job((f, args) => rpc(f, args, { token: p.access_token })); } finally { leave(p.access_token); } }
  };
}
