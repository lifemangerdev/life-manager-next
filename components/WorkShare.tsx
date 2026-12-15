'use client';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { MAX_SHARE_CHARS, newShareCode, newShareId, sealShare } from '@/lib/share';
import { captureAccount } from '@/lib/accountSession';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { jobLabel } from '@/lib/config';
import { cleanWorkCode, MIN_WORK_CODE, WorkPick, workSnapshot } from '@/lib/workshare';
import { Card, CopyBtn } from './ui';

const SENT_KEY = 'lifemgr-workshare-sent';
const STALE = 7 * 864e5;

/** Encrypts the Work side and stores it behind the link; the link lasts 30 days from the last time it was updated. */
async function pushWorkShare(S: any, share: { id: string; code: string } & WorkPick): Promise<string> {
  const account = captureAccount();
  const at = new Date().toISOString();
  const sealed = await sealShare({ at, S: workSnapshot(S, share) }, share.code);
  account.assert();
  if (sealed.length > MAX_SHARE_CHARS) return 'Your Work side is too big to share.';
  const { error } = await supabase.from('shared_views').upsert({ user_id: account.id, id: share.id, label: '💼 Work access', data: sealed, expires_at: new Date(Date.now() + 30 * 864e5).toISOString() });
  account.assert();
  if (!error) return '';
  return /shared_views|schema cache|does not exist/i.test(error.message) ? 'Sharing needs one setup step first: run “npx supabase db push --linked” in the project folder.' : 'Couldn’t update the link. Check your internet connection.';
}

/** Keeps the link up to date while you use the app: a little after your Work side changes, and before it would expire. */
export function WorkShareSync() {
  const { S } = useStore();
  const share = S.prof?.workShare;
  const text = share ? JSON.stringify(workSnapshot(S, share)) : '';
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
  const { S, setKey, readOnly } = useStore();
  const p = S.prof || {};
  const share = p.workShare;
  const [code, setCode] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const { list } = useStore();
  // what can be shared: your jobs, businesses and clients; a link made before this could be chosen shares all of it
  const choices: [string, string][] = [
    ...list('wk').map((j: any): [string, string] => [`wk:${j.id}`, jobLabel(j)]),
    ...list('biz').map((b: any): [string, string] => [`biz:${b.id}`, `🏢 ${b.name}`]),
    ...list('frl').map((x: any): [string, string] => [`frl:${x.id}`, `🤝 ${x.client}${x.prof ? ` · ${x.prof}` : ''}`]),
  ];
  const saved: Required<WorkPick> = share ? { only: share.only ?? choices.map(([v]) => v), general: share.only ? !!share.general : true } : { only: [], general: false };
  // ticks wait for Save; nothing changes for the other person until then
  const [draft, setDraft] = useState<Required<WorkPick> | null>(null);
  const pick = draft || saved;
  const setPick = (next: Required<WorkPick>) => { setDraft(next); setNote(''); };
  const changed = !!draft && (draft.general !== saved.general || [...draft.only].sort().join() !== [...saved.only].sort().join());
  const savePick = () => {
    if (!pick.only.length && !pick.general) return setNote('Tick what to share first, or turn it off.');
    setKey('prof', { ...p, workShare: { ...share, ...pick } });
    setDraft(null);
    setNote('Saved ✓ Their view changes in a moment.');
  };
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const c = code.trim();
    if (cleanWorkCode(c).length < MIN_WORK_CODE) return setNote(`Use at least ${MIN_WORK_CODE} letters or numbers.`);
    if (!pick.only.length && !pick.general) return setNote('Tick what to share first.');
    setBusy(true); setNote('');
    const next = { id: share?.id || newShareId(), code: c, ...pick };
    const bad = await pushWorkShare(S, next).catch(() => 'Couldn’t update the link. Check your internet connection.');
    setBusy(false);
    if (bad) return setNote(bad);
    setKey('prof', { ...p, workShare: next });
    setDraft(null);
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
  if (readOnly) return <Card title="💼 Work access">{share ? 'Work access is on.' : 'Work access is off.'}</Card>;
  const link = share ? `${location.origin}/work-access#${share.id}` : '';
  return (
    <Card title="💼 Work access">
      <p className="mu" style={{ marginTop: 0, fontSize: 13 }}>Let someone see your Work side with a link and a secret code, without logging in. They can look but not change anything, and they see the work tasks, habits, goals, schedule, time, contacts and <b>money</b> of what you tick below. Personal rows, passwords, documents and photos are never sent. Their view updates a little after you make changes while the app is open here.</p>
      {share ? (
        <>
          <p className="share-val"><span>{link}</span> <CopyBtn text={link} label="Copy link" /></p>
          <p className="share-val"><b>{share.code}</b> <CopyBtn text={share.code} label="Copy code" /></p>
          <p className="mu" style={{ fontSize: 12 }}>Send these separately. The link stops working if the app isn’t opened for 30 days.</p>
        </>
      ) : null}
      <fieldset className="wsh-picks">
        <legend>Which work to share?</legend>
        <div className="wsh-list">
          {choices.map(([v, l]) => (
            <label key={v} className="wsh-pick">
              <input type="checkbox" checked={pick.only.includes(v)} onChange={(e) => setPick({ ...pick, only: e.target.checked ? [...pick.only, v] : pick.only.filter((x) => x !== v) })} />
              <span>{l}</span>
            </label>
          ))}
          <label className="wsh-pick">
            <input type="checkbox" checked={pick.general} onChange={(e) => setPick({ ...pick, general: e.target.checked })} />
            <span>🗂️ Work not tied to any of these</span>
          </label>
        </div>
        {share ? <button type="button" className="btn" disabled={!changed} onClick={savePick}>Save</button> : null}
      </fieldset>
      <form onSubmit={save} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <input aria-label="Secret code" placeholder={share ? 'New secret code' : 'Choose a secret code'} autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} style={{ flex: '1 1 200px' }} />
        <button type="button" className="fclear" onClick={() => setCode(newShareCode())}>🎲 Suggest one</button>
        <button className="btn" disabled={busy}>{share ? 'Change code' : 'Save and turn on'}</button>
        {share ? <button type="button" className="fclear" disabled={busy} onClick={off}>Turn off</button> : null}
      </form>
      {note ? <p role="status" style={{ margin: '8px 0 0', fontSize: 13 }}>{note}</p> : null}
    </Card>
  );
}
