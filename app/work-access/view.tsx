'use client';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import Shell from '@/components/Shell';
import { lockScope } from '@/lib/scope';
import { openShare } from '@/lib/share';
import { StoreCtx } from '@/lib/store';
import { supabase } from '@/lib/supabase';

const ID_KEY = 'lifemgr-work-id', CODE_KEY = 'lifemgr-work-code', EMAIL_KEY = 'lifemgr-work-email';
const none = () => {};
const say = async () => 'View only.';

export function WorkAccess() {
  const [S, setS] = useState<any>(null);
  const [, setAt] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const fetchIt = async (code: string, email: string): Promise<'ok' | 'gone' | 'code' | 'email'> => {
    const id = location.hash.slice(1) || sessionStorage.getItem(ID_KEY) || '';
    const { data, error } = await supabase.rpc('get_shared_view', { view_id: id });
    if (error || !data) return 'gone';
    const open = await openShare<{ at: string; S: any; access?: { email?: string; role?: string } }>(data as string, code);
    if (!open?.S) return 'code';
    const want = String(open.access?.email || '').trim().toLowerCase();
    if (want && want !== String(email || '').trim().toLowerCase()) return 'email';
    sessionStorage.setItem(ID_KEY, id);
    setAt((was) => { if (was !== open.at) setS({ ...open.S, _accessRole: open.access?.role || 'viewer' }); return open.at; });
    return 'ok';
  };
  const leave = () => { sessionStorage.removeItem(CODE_KEY); sessionStorage.removeItem(EMAIL_KEY); lockScope(null); setS(null); setAt(''); };
  useEffect(() => {
    const code = sessionStorage.getItem(CODE_KEY);
    const email = sessionStorage.getItem(EMAIL_KEY) || '';
    if (!code) return;
    lockScope('work');
    fetchIt(code, email).then((r) => { if (r !== 'ok') leave(); }).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!S) return;
    const i = setInterval(() => {
      const code = sessionStorage.getItem(CODE_KEY); const email = sessionStorage.getItem(EMAIL_KEY) || '';
      if (code) fetchIt(code, email).then((r) => { if (r !== 'ok') { leave(); setErr('This access has ended, or its code/email access has changed.'); } }).catch(() => {});
    }, 60000);
    return () => clearInterval(i);
  }, [!S]); // eslint-disable-line react-hooks/exhaustive-deps
  const value = useMemo(() => S && (() => {
    const role = S._accessRole === 'editor' ? 'editor' : 'viewer';
    const readOnly = role !== 'editor';
    const can = !readOnly;
    const list = (k: string) => (Array.isArray(S[k]) ? S[k] : []);
    const add = can ? (k: string, row: any) => { setS((cur: any) => ({ ...cur, [k]: [...(Array.isArray(cur?.[k]) ? cur[k] : []), row] })); } : none;
    const patch = can ? (k: string, id: any, fields: any) => { setS((cur: any) => ({ ...cur, [k]: (Array.isArray(cur?.[k]) ? cur[k] : []).map((r: any) => r.id === id ? { ...r, ...fields } : r) })); } : none;
    const del = can ? (k: string, id: any) => { setS((cur: any) => ({ ...cur, [k]: (Array.isArray(cur?.[k]) ? cur[k] : []).filter((r: any) => r.id !== id) })); } : none;
    const setKey = can ? (k: string, v: any) => { setS((cur: any) => ({ ...cur, [k]: v })); } : none;
    return {
      S, authReady: true, authenticated: true, readOnly, saveError: can ? 'Shared write access: changes are local to this view (not synced back to owner yet).' : '', loginPhone: '',
      login: say, signup: say, logout: async () => leave(), add, del, patch, setKey, replaceAll: none, list,
      vault: 'off' as const, vaultSetup: say, vaultUnlock: async () => false, vaultLock: async () => {}, vaultChange: async () => {},
    };
  })(), [S]); // eslint-disable-line react-hooks/exhaustive-deps
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const code = String(fd.get('code') || '');
    const email = String(fd.get('email') || '').trim().toLowerCase();
    if (!code) return;
    setBusy(true); setErr('');
    try {
      const r = await fetchIt(code, email);
      if (r === 'gone') setErr('This link has expired, was turned off, or isn’t right.');
      else if (r === 'code') setErr('That passcode isn’t right.');
      else if (r === 'email') setErr('That email doesn’t have access to this link.');
      else { sessionStorage.setItem(CODE_KEY, code); sessionStorage.setItem(EMAIL_KEY, email); lockScope('work'); }
    } catch { setErr('Couldn’t open it. Check your internet connection.'); }
    setBusy(false);
  };
  if (value) return <StoreCtx.Provider value={value as any}><Shell /></StoreCtx.Provider>;
  return (
    <main className="login-wrap">
      <section className="card login-card">
        <h1 style={{ fontSize: 20, margin: '0 0 6px' }}>💼 Work access</h1>
        <p className="mu" style={{ marginTop: 0 }}>Enter the email and passcode you were given.</p>
        <form onSubmit={submit} style={{ display: 'grid', gap: 8 }}>
          <input name="email" type="email" aria-label="Email" autoComplete="email" placeholder="Email" />
          <input name="code" aria-label="Passcode" autoComplete="off" placeholder="Passcode" autoFocus />
          {err ? <p role="alert" style={{ color: 'var(--rd)', margin: '8px 0 0' }}>{err}</p> : null}
          <button className="btn" disabled={busy} style={{ marginTop: 2 }}>{busy ? 'Unlocking…' : 'Open'}</button>
        </form>
      </section>
    </main>
  );
}
