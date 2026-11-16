'use client';
import { FormEvent, useEffect, useState } from 'react';
import { checkCode, forgetGuest, Guest, keepGuest, memberEmail, savedGuest } from '@/lib/projects';
import { GuestProject } from '@/components/Projects';

/*
 * 🔗 A shared project's link: type the email or phone number the owner added you with and the secret code they sent,
 * and the project opens right here, no account or login. Only that project is reachable (each call checks them again).
 */
export function ProjectJoin() {
  const [pid, setPid] = useState('');
  const [id, setId] = useState(''), [code, setCode] = useState('');
  const [g, setG] = useState<Guest | null>(null);
  const [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  // opened before in this browser: straight back in
  useEffect(() => { const p = location.hash.slice(1).trim(); setPid(p); if (p) setG(savedGuest(p)); }, []);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setErr(''); setBusy(true);
    try {
      const c = code.trim().toUpperCase();
      if (!(await checkCode(pid, id, c))) { setErr('That email / phone and code don’t match this project. Check them with the person who shared it.'); return; }
      const guest = { pid, mail: memberEmail(id), code: c };
      keepGuest(guest);
      setG(guest);
    } catch (x: any) {
      setErr(x?.message || 'Something went wrong. Try again.');
    } finally { setBusy(false); }
  };
  if (g) return <div className="join-open"><GuestProject g={g} onLeave={() => { forgetGuest(g.pid); setG(null); }} /></div>;
  return (
    <main className="join-page">
      <form className="card join-card" onSubmit={submit}>
        <h1>🤝 Open a shared project</h1>
        {!pid ? <p style={{ color: 'var(--rd)' }}>This link is incomplete: ask for the project link again.</p> : null}
        <p className="mu">Type the email or phone number you were added with, and the secret code you were sent. No account or login needed: you’ll see this project only.</p>
        <label>📧 Email or phone<input value={id} onChange={(e) => setId(e.target.value)} required autoFocus autoComplete="username" placeholder="you@example.com or 98765 43210" /></label>
        <label>🔑 Secret code<input value={code} onChange={(e) => setCode(e.target.value)} required autoComplete="one-time-code" placeholder="e.g. K7QPM-2XW9D" style={{ textTransform: 'uppercase' }} /></label>
        {err ? <p style={{ color: 'var(--rd)', margin: 0 }}>{err}</p> : null}
        <button className="btn" disabled={busy || !pid}>{busy ? 'Checking…' : 'Open project'}</button>
        <p className="mu" style={{ fontSize: 12, marginBottom: 0 }}>This browser remembers it, so the link opens the project directly next time (✕ to forget it).</p>
      </form>
    </main>
  );
}
