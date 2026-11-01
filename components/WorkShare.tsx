'use client';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { MAX_SHARE_CHARS, newShareCode, newShareId, sealShare } from '@/lib/share';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { cleanWorkCode, MIN_WORK_CODE, workSnapshot } from '@/lib/workshare';
import { Card, CopyBtn } from './ui';

const SENT_KEY = 'lifemgr-workshare-sent';
const STALE = 7 * 864e5;

/** Encrypts the Work side and stores it behind the link; the link lasts 30 days from the last time it was updated. */
async function pushWorkShare(S: any, share: { id: string; code: string }): Promise<string> {
  const at = new Date().toISOString();
  const sealed = await sealShare({ at, S: workSnapshot(S) }, share.code);
  if (sealed.length > MAX_SHARE_CHARS) return 'Your Work side is too big to share.';
  const { error } = await supabase.from('shared_views').upsert({ id: share.id, label: '💼 Work access', data: sealed, expires_at: new Date(Date.now() + 30 * 864e5).toISOString() });
  if (!error) return '';
  return /shared_views|schema cache|does not exist/i.test(error.message) ? 'Sharing needs one setup step first: run “npx supabase db push --linked” in the project folder.' : 'Couldn’t update the link. Check your internet connection.';
}

/** Keeps the link up to date while you use the app: a little after your Work side changes, and before it would expire. */
export function WorkShareSync() {
  const { S } = useStore();
  const share = S.prof?.workShare;
  const text = share ? JSON.stringify(workSnapshot(S)) : '';
  const latest = useRef(S);
  latest.current = S;
  useEffect(() => {
    if (!share) return;
    const key = `${share.id}|${share.code}|${text}`;
    const t = setTimeout(async () => {
      let was: any = {};
      try { was = JSON.parse(localStorage.getItem(SENT_KEY) || '{}'); } catch {}
      if (was.key === key && Date.now() - (was.at || 0) < STALE) return;
      const bad = await pushWorkShare(latest.current, share).catch(() => 'failed');
      if (!bad) try { localStorage.setItem(SENT_KEY, JSON.stringify({ key, at: Date.now() })); } catch {}
    }, 10000);
    return () => clearTimeout(t);
  }, [share?.id, share?.code, text]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** Settings › 💼 Work access: your own secret code, the link, and turning it off. */
export function WorkShareSettings() {
  const { S, setKey } = useStore();
  const p = S.prof || {};
  const share = p.workShare;
  const [code, setCode] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const c = code.trim();
    if (cleanWorkCode(c).length < MIN_WORK_CODE) return setNote(`Use at least ${MIN_WORK_CODE} letters or numbers.`);
    setBusy(true); setNote('');
    const next = { id: share?.id || newShareId(), code: c };
    const bad = await pushWorkShare(S, next).catch(() => 'Couldn’t update the link. Check your internet connection.');
    setBusy(false);
    if (bad) return setNote(bad);
    setKey('prof', { ...p, workShare: next });
    setCode('');
    setNote(share ? 'Code changed ✓ The old code no longer opens it.' : 'Work access is on ✓');
  };
  const off = async () => {
    setBusy(true); setNote('');
    const { error } = await supabase.from('shared_views').delete().eq('id', share.id);
    setBusy(false);
    if (error) return setNote('Couldn’t turn it off. Check your internet connection.');
    const { workShare: _, ...rest } = p;
    setKey('prof', rest);
    setNote('Work access is off ✓ The link no longer opens.');
  };
  const link = share ? `${location.origin}/work-access#${share.id}` : '';
  return (
    <Card title="💼 Work access">
      <p className="mu" style={{ marginTop: 0, fontSize: 13 }}>Let someone see your Work side with a link and a secret code, without logging in. They can look but not change anything, and they see your work tasks, habits, goals, schedule, time, contacts, jobs and businesses, including <b>work money</b>. Personal rows, passwords, documents and photos are never sent. Their view updates a little after you make changes while the app is open here.</p>
      {share ? (
        <>
          <p className="share-val"><span>{link}</span> <CopyBtn text={link} label="Copy link" /></p>
          <p className="share-val"><b>{share.code}</b> <CopyBtn text={share.code} label="Copy code" /></p>
          <p className="mu" style={{ fontSize: 12 }}>Send these separately. The link stops working if the app isn’t opened for 30 days.</p>
        </>
      ) : null}
      <form onSubmit={save} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <input aria-label="Secret code" placeholder={share ? 'New secret code' : 'Choose a secret code'} autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} style={{ flex: '1 1 200px' }} />
        <button type="button" className="fclear" onClick={() => setCode(newShareCode())}>🎲 Suggest one</button>
        <button className="btn" disabled={busy}>{share ? 'Change code' : 'Turn on'}</button>
        {share ? <button type="button" className="fclear" disabled={busy} onClick={off}>Turn off</button> : null}
      </form>
      {note ? <p role="status" style={{ margin: '8px 0 0', fontSize: 13 }}>{note}</p> : null}
    </Card>
  );
}
