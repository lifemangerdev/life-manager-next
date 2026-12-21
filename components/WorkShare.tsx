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
type Grant = { id: string; email: string; code: string; role: 'viewer' | 'editor'; only: string[]; general: boolean };

async function pushGrant(S: any, grant: Grant): Promise<string> {
  const account = captureAccount();
  const at = new Date().toISOString();
  const sealed = await sealShare({ at, S: workSnapshot(S, grant), access: { email: grant.email.toLowerCase(), role: grant.role, only: grant.only, general: grant.general } }, grant.code);
  account.assert();
  if (sealed.length > MAX_SHARE_CHARS) return 'Your Work side is too big to share.';
  const { error } = await supabase.from('shared_views').upsert({ user_id: account.id, id: grant.id, label: `💼 Work access: ${grant.email}`, data: sealed, expires_at: new Date(Date.now() + 30 * 864e5).toISOString() });
  account.assert();
  if (!error) return '';
  return /shared_views|schema cache|does not exist/i.test(error.message) ? 'Sharing needs one setup step first: run “npx supabase db push --linked” in the project folder.' : 'Couldn’t update the link. Check your internet connection.';
}

export function WorkShareSync() {
  const { S } = useStore();
  const share = S.prof?.workShare;
  const grants: Grant[] = Array.isArray(share?.grants) ? share.grants : (share?.id ? [{ id: share.id, email: '', code: share.code, role: 'viewer', only: share.only || [], general: !!share.general }] : []);
  const text = JSON.stringify(grants.map((g) => [g.id, g.code, g.email, g.role, g.only, g.general, JSON.stringify(workSnapshot(S, g))]));
  const latest = useRef(S); latest.current = S;
  useEffect(() => {
    if (!grants.length) return;
    const key = text;
    const t = setTimeout(async () => {
      let was: any = {};
      try { was = JSON.parse(localStorage.getItem(SENT_KEY) || '{}'); } catch {}
      if (was.key === key && Date.now() - (was.at || 0) < STALE) return;
      for (const g of grants) { const bad = await pushGrant(latest.current, g).catch(() => 'failed'); if (bad) return; }
      try { localStorage.setItem(SENT_KEY, JSON.stringify({ key, at: Date.now() })); } catch {}
    }, 10000);
    return () => clearTimeout(t);
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export function WorkShareSettings() {
  const { S, setKey, readOnly, list } = useStore();
  const p = S.prof || {};
  const share = p.workShare;
  const grants: Grant[] = Array.isArray(share?.grants) ? share.grants : (share?.id ? [{ id: share.id, email: '', code: share.code, role: 'viewer', only: share.only || [], general: !!share.general }] : []);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [draft, setDraft] = useState<Partial<Grant>>({ email: '', code: '', role: 'viewer', only: [], general: false });
  const choices: [string, string][] = [
    ...list('wk').map((j: any): [string, string] => [`wk:${j.id}`, jobLabel(j)]),
    ...list('biz').map((b: any): [string, string] => [`biz:${b.id}`, `🏢 ${b.name}`]),
    ...list('frl').map((x: any): [string, string] => [`frl:${x.id}`, `🤝 ${x.client}${x.prof ? ` · ${x.prof}` : ''}`]),
  ];
  const setDraftPick = (next: Partial<Grant>) => { setDraft(next); setNote(''); };
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const email = String(draft.email || '').trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setNote('Enter a valid email address.');
    const code = String(draft.code || '').trim();
    if (cleanWorkCode(code).length < MIN_WORK_CODE) return setNote(`Use at least ${MIN_WORK_CODE} letters or numbers.`);
    const only = Array.isArray(draft.only) ? draft.only : [];
    const general = !!draft.general;
    if (!only.length && !general) return setNote('Tick which business/job to share.');
    setBusy(true); setNote('');
    const next: Grant = { id: (draft.id as string) || newShareId(), email, code, role: draft.role === 'editor' ? 'editor' : 'viewer', only, general };
    const bad = await pushGrant(S, next).catch(() => 'Couldn’t update the link. Check your internet connection.');
    setBusy(false);
    if (bad) return setNote(bad);
    const rest = grants.filter((g) => g.id !== next.id && g.email.toLowerCase() !== email);
    setKey('prof', { ...p, workShare: { grants: [...rest, next] } });
    setDraft({ email: '', code: '', role: 'viewer', only: [], general: false });
    setNote('Access saved ✓');
  };
  const remove = async (g: Grant) => {
    setBusy(true); setNote('');
    const { error } = await supabase.from('shared_views').delete().eq('id', g.id);
    setBusy(false);
    if (error) return setNote('Couldn’t remove access. Check your internet connection.');
    const next = grants.filter((x) => x.id !== g.id);
    setKey('prof', { ...p, workShare: { grants: next } });
  };
  if (readOnly) return <Card title="💼 Work access">{grants.length ? `Shared with ${grants.length} email(s).` : 'Work access is off.'}</Card>;
  return (
    <Card title="💼 Work access">
      <p className="mu" style={{ marginTop: 0, fontSize: 13 }}>Give a specific person access by email + passcode to selected business/job data. They open the link and enter that email and passcode. <b>Read only</b> can view; <b>Write</b> can edit in the shared view (changes are local to that shared session for now, not synced back to owner).</p>
      {grants.length ? <div style={{ display: 'grid', gap: 8, marginBottom: 12 }}>
        {grants.map((g) => {
          const link = `${location.origin}/work-access#${g.id}`;
          return <div key={g.id} className="card" style={{ margin: 0, padding: 10 }}>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <div><b>{g.email || '(no email)'}</b> <span className="mu">· {g.role === 'editor' ? 'Write' : 'Read only'}</span></div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button type="button" className="fclear" onClick={() => setDraft(g)}>Edit</button>
                <button type="button" className="fclear" disabled={busy} onClick={() => remove(g)}>Remove</button>
              </div>
            </div>
            <p className="share-val" style={{ margin: '6px 0' }}><span>{link}</span> <CopyBtn text={link} label="Copy link" /></p>
            <p className="share-val" style={{ margin: '6px 0' }}><b>{g.code}</b> <CopyBtn text={g.code} label="Copy code" /></p>
          </div>;
        })}
      </div> : null}
      <form onSubmit={save} style={{ display: 'grid', gap: 8 }}>
        <label>Email to give access<input type="email" value={String(draft.email || '')} onChange={(e) => setDraftPick({ ...draft, email: e.target.value })} placeholder="name@example.com" /></label>
        <label>Control<select value={draft.role || 'viewer'} onChange={(e) => setDraftPick({ ...draft, role: e.target.value as any })}><option value="viewer">Read only</option><option value="editor">Write</option></select></label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <input aria-label="Passcode" placeholder="Passcode" autoComplete="off" value={String(draft.code || '')} onChange={(e) => setDraftPick({ ...draft, code: e.target.value })} style={{ flex: '1 1 200px' }} />
          <button type="button" className="fclear" onClick={() => setDraftPick({ ...draft, code: newShareCode() })}>🎲 Suggest one</button>
        </div>
        <fieldset className="wsh-picks"><legend>Which business/job?</legend><div className="wsh-list">
          {choices.map(([v, l]) => <label key={v} className="wsh-pick"><input type="checkbox" checked={(draft.only || []).includes(v)} onChange={(e) => setDraftPick({ ...draft, only: e.target.checked ? [...(draft.only || []), v] : (draft.only || []).filter((x) => x !== v) })} /><span>{l}</span></label>)}
          <label className="wsh-pick"><input type="checkbox" checked={!!draft.general} onChange={(e) => setDraftPick({ ...draft, general: e.target.checked })} /><span>🗂️ Work not tied to any of these</span></label>
        </div></fieldset>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn" disabled={busy}>{draft.id ? 'Save access' : 'Give access'}</button>
          {draft.id ? <button type="button" className="fclear" onClick={() => setDraft({ email: '', code: '', role: 'viewer', only: [], general: false })}>Cancel</button> : null}
        </div>
      </form>
      {note ? <p role="status" style={{ margin: '8px 0 0', fontSize: 13 }}>{note}</p> : null}
    </Card>
  );
}
