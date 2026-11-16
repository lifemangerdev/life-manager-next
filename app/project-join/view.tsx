'use client';
import { FormEvent, useEffect, useState } from 'react';
import { checkCode, memberEmail, OPEN_PROJECT } from '@/lib/projects';
import { supabase } from '@/lib/supabase';

/*
 * 🔗 A shared project's link: type the email or phone number the owner added you with and the secret code they sent.
 * Once they match, you're signed up (the code is your first password) or logged in, and the app opens on that project
 * only (Vision and Goals › 🤝 Projects). Nothing else of the owner's is ever shared.
 */
export function ProjectJoin() {
  const [pid, setPid] = useState('');
  const [id, setId] = useState(''), [code, setCode] = useState(''), [pw, setPw] = useState('');
  const [needPw, setNeedPw] = useState(false);
  const [name, setName] = useState('');
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { setPid(location.hash.slice(1).trim()); }, []);
  const go = () => {
    try { localStorage.setItem('lifemgr-goal-level', 'prj'); localStorage.setItem(OPEN_PROJECT, pid); } catch {}
    location.href = '/vision-and-goals';
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr(''); setBusy(true);
    try {
      const email = memberEmail(id), c = code.trim().toUpperCase();
      if (!needPw) {
        const n = await checkCode(pid, id, c);
        if (!n) { setErr('That email / phone and code don’t match this project. Check them with the person who shared it.'); return; }
        setName(n);
        // already signed in as them: straight in
        const { data: s } = await supabase.auth.getSession();
        if (s.session?.user.email?.toLowerCase() === email) return go();
        if (s.session) await supabase.auth.signOut();
        // the code is the first password: log in with it, else make the account
        const tried = await supabase.auth.signInWithPassword({ email, password: c });
        if (!tried.error) return go();
        const made = await supabase.auth.signUp({ email, password: c });
        if (!made.error && made.data.session) return go();
        if (made.error && !/already|registered|exists/i.test(made.error.message)) { setErr(made.error.message); return; }
        // they have an account with their own password
        setNeedPw(true);
        return;
      }
      const r = await supabase.auth.signInWithPassword({ email, password: pw });
      if (r.error) { setErr('That password isn’t right. It’s the one you log in to Life Manager with.'); return; }
      go();
    } catch (x: any) {
      setErr(x?.message || 'Something went wrong. Try again.');
    } finally { setBusy(false); }
  };
  return (
    <main className="join-page">
      <form className="card join-card" onSubmit={submit}>
        <h1>🤝 Join {name ? `“${name}”` : 'a project'}</h1>
        {!pid ? <p style={{ color: 'var(--rd)' }}>This link is incomplete: ask for the project link again.</p> : null}
        <p className="mu">Type the email or phone number you were added with, and the secret code you were sent. You’ll see this project only.</p>
        <label>📧 Email or phone<input value={id} onChange={(e) => setId(e.target.value)} required autoFocus autoComplete="username" placeholder="you@example.com or 98765 43210" disabled={needPw} /></label>
        <label>🔑 Secret code<input value={code} onChange={(e) => setCode(e.target.value)} required autoComplete="one-time-code" placeholder="e.g. K7QPM-2XW9D" disabled={needPw} style={{ textTransform: 'uppercase' }} /></label>
        {needPw ? (
          <label>🔒 Your Life Manager password<input type="password" value={pw} onChange={(e) => setPw(e.target.value)} required autoFocus autoComplete="current-password" />
            <small className="mu">You already have an account with this email / phone: log in with your own password.</small></label>
        ) : null}
        {err ? <p style={{ color: 'var(--rd)', margin: 0 }}>{err}</p> : null}
        <button className="btn" disabled={busy || !pid}>{busy ? 'Checking…' : needPw ? 'Log in and open' : 'Open project'}</button>
        <p className="mu" style={{ fontSize: 12, marginBottom: 0 }}>New here? Your account is made with this email / phone, and the code is your first password (change it later in Settings › Account).</p>
      </form>
    </main>
  );
}
