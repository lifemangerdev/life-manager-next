'use client';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { MAX_SHARE_CHARS, newShareCode, newShareId, sealShare } from '@/lib/share';
import { captureAccount } from '@/lib/accountSession';
import { useStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import { noteShareSnapshot, type NoteShare } from '@/lib/noteshare';
import { Card, CopyBtn, Popup } from './ui';

const SENT_KEY = 'lifemgr-noteshare-sent';
const STALE = 7 * 864e5;

async function pushNoteShare(S: any, share: NoteShare): Promise<string> {
  const account = captureAccount();
  const at = new Date().toISOString();
  const sealed = await sealShare({ at, S: noteShareSnapshot(S, share) }, share.code);
  account.assert();
  if (sealed.length > MAX_SHARE_CHARS) return 'These notes are too big to share.';
  const { error } = await supabase.from('shared_views').upsert({ user_id: account.id, id: share.id, label: `📝 Notes: ${share.name}`, data: sealed, expires_at: new Date(Date.now() + 30 * 864e5).toISOString() });
  account.assert();
  if (!error) return '';
  return /shared_views|schema cache|does not exist/i.test(error.message) ? 'Sharing needs one setup step first: run “npx supabase db push --linked” in the project folder.' : 'Couldn’t update the link. Check your internet connection.';
}

export function NoteShareSync() {
  const { S } = useStore();
  const shares: Record<string, NoteShare> = S.prof?.noteShares || {};
  const text = JSON.stringify(Object.values(shares).map((s) => [s.id, s.code, s.role, s.biz, JSON.stringify(noteShareSnapshot(S, s))]));
  const latest = useRef(S);
  latest.current = S;
  useEffect(() => {
    const vals = Object.values(shares);
    if (!vals.length) return;
    const key = `${text}`;
    const t = setTimeout(async () => {
      let was: any = {};
      try { was = JSON.parse(localStorage.getItem(SENT_KEY) || '{}'); } catch {}
      if (was.key === key && Date.now() - (was.at || 0) < STALE) return;
      for (const sh of vals) {
        const bad = await pushNoteShare(latest.current, sh).catch(() => 'failed');
        if (bad) return;
      }
      try { localStorage.setItem(SENT_KEY, JSON.stringify({ key, at: Date.now() })); } catch {}
    }, 10000);
    return () => clearTimeout(t);
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export function NoteShareButton({ biz, name }: { biz: string; name: string }) {
  const { S, setKey, readOnly } = useStore();
  const p = S.prof || {};
  const shares: Record<string, NoteShare> = p.noteShares || {};
  const share = shares[biz];
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [role, setRole] = useState<'viewer' | 'editor'>(share?.role || 'viewer');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  useEffect(() => { setRole(share?.role || 'viewer'); }, [share?.role, open]);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const c = code.trim();
    if (c.replace(/[\s-]/g, '').length < 8) return setNote('Use at least 8 letters or numbers.');
    setBusy(true); setNote('');
    const next: NoteShare = { id: share?.id || newShareId(), code: c, role, biz, name };
    const bad = await pushNoteShare(S, next).catch(() => 'Couldn’t update the link. Check your internet connection.');
    setBusy(false);
    if (bad) return setNote(bad);
    setKey('prof', { ...p, noteShares: { ...shares, [biz]: next } });
    setCode('');
    setNote(share ? 'Updated ✓ The old code no longer opens it.' : 'Sharing is on ✓');
  };
  const off = async () => {
    if (!share) return;
    setBusy(true); setNote('');
    const { error } = await supabase.from('shared_views').delete().eq('id', share.id);
    setBusy(false);
    if (error) return setNote('Couldn’t turn it off. Check your internet connection.');
    const next = { ...shares }; delete next[biz];
    setKey('prof', { ...p, noteShares: next });
    setNote('Sharing is off ✓ The link no longer opens.');
  };
  if (readOnly) return null;
  const link = share ? `${location.origin}/shared-notes#${share.id}` : '';
  return <>
    <button type="button" className="fclear" title="Share these notes with a link and a secret code" onClick={() => { setOpen(true); setNote(''); }}>🔗 Share access</button>
    {open ? <Popup title={`🔗 Share notes · ${name}`} onClose={() => setOpen(false)}>
      <p className="mu" style={{ marginTop: 0, fontSize: 13 }}>Let someone see <b>{name}</b> notes with a link and a secret code, without logging in. Personal notes are never shared. The link updates a little after you make changes while the app is open here.</p>
      {share ? <>
        <p className="share-val"><span>{link}</span> <CopyBtn text={link} label="Copy link" /></p>
        <p className="share-val"><b>{share.code}</b> <CopyBtn text={share.code} label="Copy code" /></p>
        <p className="mu" style={{ fontSize: 12 }}>Send these separately. Current access: <b>{share.role === 'editor' ? 'Editor' : 'Read only'}</b>.</p>
      </> : null}
      <form onSubmit={save} style={{ display: 'grid', gap: 8 }}>
        <label>Access <select value={role} onChange={(e) => setRole(e.target.value as any)}><option value="viewer">Read only</option><option value="editor">Editor</option></select></label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <input aria-label="Secret code" placeholder={share ? 'New secret code' : 'Choose a secret code'} autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} style={{ flex: '1 1 200px' }} />
          <button type="button" className="fclear" onClick={() => setCode(newShareCode())}>🎲 Suggest one</button>
        </div>
        <div className="modal-act">
          <button className="btn" disabled={busy}>{share ? 'Save / change code' : 'Save and turn on'}</button>
          {share ? <button type="button" className="fclear" disabled={busy} onClick={off}>Turn off</button> : null}
        </div>
      </form>
      {note ? <p role="status" style={{ margin: '8px 0 0', fontSize: 13 }}>{note}</p> : null}
    </Popup> : null}
  </>;
}
