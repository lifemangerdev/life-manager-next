'use client';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { openShare } from '@/lib/share';
import { supabase } from '@/lib/supabase';
import { Notes } from '@/components/pages/notes';
import { StoreCtx } from '@/lib/store';

const ID_KEY = 'lifemgr-notes-id', CODE_KEY = 'lifemgr-notes-code';
const say = async () => 'View only.';

export function SharedNotes() {
  const [S, setS] = useState<any>(null);
  const [, setAt] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const fetchIt = async (code: string): Promise<'ok' | 'gone' | 'code'> => {
    const id = location.hash.slice(1) || sessionStorage.getItem(ID_KEY) || '';
    const { data, error } = await supabase.rpc('get_shared_view', { view_id: id });
    if (error || !data) return 'gone';
    const open = await openShare<{ at: string; S: any }>(data as string, code);
    if (!open?.S?.noteShare) return 'code';
    sessionStorage.setItem(ID_KEY, id);
    setAt((was) => { if (was !== open.at) setS(open.S); return open.at; });
    return 'ok';
  };
  const leave = () => { sessionStorage.removeItem(CODE_KEY); setS(null); setAt(''); };
  useEffect(() => { const code = sessionStorage.getItem(CODE_KEY); if (code) fetchIt(code).then((r) => { if (r !== 'ok') leave(); }).catch(() => {}); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!S) return; const i = setInterval(() => { const code = sessionStorage.getItem(CODE_KEY); if (code) fetchIt(code).then((r) => { if (r !== 'ok') { leave(); setErr('This access has ended, or its code has changed.'); } }).catch(() => {}); }, 60000); return () => clearInterval(i); }, [!S]); // eslint-disable-line react-hooks/exhaustive-deps

  const value = useMemo(() => S && (() => {
    const role = S.noteShare?.role || 'viewer';
    const readOnly = role !== 'editor';
    const biz = String(S.noteShare?.biz || '');
    const list = (k: string) => (k === 'note' ? (Array.isArray(S.note) ? S.note : []) : []);
    const add = readOnly ? (() => {}) : (_: string, row: any) => { setS((cur: any) => ({ ...cur, note: [...(cur.note || []), { ...row, share: 'Work', biz: [biz] }] })); };
    const patch = readOnly ? (() => {}) : (_: string, id: any, fields: any) => { setS((cur: any) => ({ ...cur, note: (cur.note || []).map((r: any) => r.id === id ? { ...r, ...fields } : r) })); };
    const del = readOnly ? (() => {}) : (_: string, id: any) => { setS((cur: any) => ({ ...cur, note: (cur.note || []).filter((r: any) => r.id !== id) })); };
    const setKey = readOnly ? (() => {}) : (k: string, v: any) => { setS((cur: any) => ({ ...cur, [k]: v })); };
    return {
      S, authReady: true, authenticated: true, readOnly, saveError: role === 'editor' ? 'Shared editor: changes are local to this view (not synced back to owner yet).' : '', loginPhone: '',
      login: say, signup: say, logout: async () => leave(), add, del, patch, setKey, replaceAll: () => {}, list,
      vault: 'off' as const, vaultSetup: say, vaultUnlock: async () => false, vaultLock: async () => {}, vaultChange: async () => {},
    };
  })(), [S]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get('code') || '');
    if (!code) return;
    setBusy(true); setErr('');
    try {
      const r = await fetchIt(code);
      if (r === 'gone') setErr('This link has expired, was turned off, or isn’t right.');
      else if (r === 'code') setErr('That code isn’t right.');
      else sessionStorage.setItem(CODE_KEY, code);
    } catch { setErr('Couldn’t open it. Check your internet connection.'); }
    setBusy(false);
  };
  if (value) return <StoreCtx.Provider value={value as any}>
    <main style={{ maxWidth: 1100, margin: '0 auto', padding: 16 }}>
      {S?.noteShare?.logo ? <div style={{ marginBottom: 12, borderRadius: 14, overflow: 'hidden', border: '1px solid var(--bd)', background: 'var(--sf)' }}>
        <img src={String((S.noteShare.logo as any).url || S.noteShare.logo)} alt="" style={{ width: '100%', maxHeight: 180, objectFit: 'contain', display: 'block', background: '#fff', padding: 12 }} />
      </div> : null}
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 8 }}>
        <div>
          <h1 style={{ fontSize: 20, margin: 0 }}>📝 {S?.noteShare?.name || 'Shared notes'}</h1>
          <p className="mu" style={{ margin: '4px 0 0' }}>{S?.noteShare?.role === 'editor' ? 'Editor access (changes in this view are not synced back to owner yet).' : 'Read-only access.'}</p>
        </div>
      </div>
      <Notes />
    </main>
  </StoreCtx.Provider>;
  return (
    <main className="login-wrap">
      <section className="card login-card">
        <h1 style={{ fontSize: 20, margin: '0 0 6px' }}>📝 Shared notes</h1>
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
