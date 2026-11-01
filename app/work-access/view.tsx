'use client';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import Shell from '@/components/Shell';
import { lockScope } from '@/lib/scope';
import { openShare } from '@/lib/share';
import { StoreCtx } from '@/lib/store';
import { supabase } from '@/lib/supabase';

const ID_KEY = 'lifemgr-work-id', CODE_KEY = 'lifemgr-work-code';
const none = () => {};
const say = async () => 'View only.';

/** 💼 Someone's Work side, from a link and a secret code: read-only, and it picks up their changes. */
export function WorkAccess() {
  const [S, setS] = useState<any>(null);
  const [at, setAt] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const fetchIt = async (code: string): Promise<'ok' | 'gone' | 'code'> => {
    // moving between tabs rewrites the address, so the link's id is kept for this tab too
    const id = location.hash.slice(1) || sessionStorage.getItem(ID_KEY) || '';
    const { data, error } = await supabase.rpc('get_shared_view', { view_id: id });
    if (error || !data) return 'gone';
    const open = await openShare<{ at: string; S: any }>(data as string, code);
    if (!open?.S) return 'code';
    sessionStorage.setItem(ID_KEY, id);
    setAt((was) => { if (was !== open.at) setS(open.S); return open.at; });
    return 'ok';
  };
  const leave = () => { sessionStorage.removeItem(CODE_KEY); lockScope(null); setS(null); setAt(''); };
  useEffect(() => {
    const code = sessionStorage.getItem(CODE_KEY);
    if (!code) return;
    lockScope('work');
    fetchIt(code).then((r) => { if (r !== 'ok') leave(); }).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // their changes come through; a changed code or a revoked link ends this view
  useEffect(() => {
    if (!S) return;
    const i = setInterval(() => {
      const code = sessionStorage.getItem(CODE_KEY);
      if (code) fetchIt(code).then((r) => { if (r !== 'ok') { leave(); setErr('This access has ended, or its code has changed.'); } }).catch(() => {});
    }, 60000);
    return () => clearInterval(i);
  }, [!S]); // eslint-disable-line react-hooks/exhaustive-deps
  const value = useMemo(() => S && ({
    S, authReady: true, authenticated: true, readOnly: true, saveError: '', loginPhone: '',
    login: say, signup: say, logout: async () => leave(), add: none, del: none, patch: none, setKey: none, replaceAll: none,
    list: (k: string) => (Array.isArray(S[k]) ? S[k] : []),
    vault: 'off' as const, vaultSetup: say, vaultUnlock: async () => false, vaultLock: async () => {}, vaultChange: async () => {},
  }), [S]); // eslint-disable-line react-hooks/exhaustive-deps
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get('code') || '');
    if (!code) return;
    setBusy(true); setErr('');
    try {
      const r = await fetchIt(code);
      if (r === 'gone') setErr('This link has expired, was turned off, or isn’t right.');
      else if (r === 'code') setErr('That code isn’t right.');
      else { sessionStorage.setItem(CODE_KEY, code); lockScope('work'); }
    } catch { setErr('Couldn’t open it. Check your internet connection.'); }
    setBusy(false);
  };
  if (value) return <StoreCtx.Provider value={value as any}><Shell /></StoreCtx.Provider>;
  return (
    <main className="login-wrap">
      <section className="card login-card">
        <h1 style={{ fontSize: 20, margin: '0 0 6px' }}>💼 Work access</h1>
        <p className="mu" style={{ marginTop: 0 }}>Enter the secret code you were given.</p>
        <form onSubmit={submit}>
          <input name="code" aria-label="Secret code" autoComplete="off" autoFocus style={{ width: '100%' }} />
          {err ? <p role="alert" style={{ color: 'var(--rd)', margin: '8px 0 0' }}>{err}</p> : null}
          <button className="btn" disabled={busy} style={{ marginTop: 10 }}>{busy ? 'Unlocking…' : 'Open'}</button>
        </form>
      </section>
    </main>
  );
}
