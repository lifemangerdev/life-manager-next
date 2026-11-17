'use client';
import { captureAccount } from '@/lib/accountSession';
import { RefObject, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { printableCopy } from '@/lib/print';
import { MAX_SHARE_CHARS, NEVER_SHARED, newShareCode, newShareId, sealShare } from '@/lib/share';
import { fmtDate } from '@/lib/util';
import { CopyBtn } from './ui';
import { Popup } from './ui';

const DAYS: [number, string][] = [[1, '1 day'], [7, '7 days'], [30, '30 days']];

/** 🔗 Share this page as it looks now: a snapshot behind a link and a secret code, until it expires or you revoke it. */
export function ShareView({ root, title, page }: { root: RefObject<HTMLDivElement | null>; title: string; page: string }) {
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState(7);
  const [made, setMade] = useState<{ link: string; code: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [mine, setMine] = useState<any[]>([]);
  const blocked = NEVER_SHARED.includes(page);
  const load = async () => {
    const { data } = await supabase.from('shared_views').select('id, label, expires_at').order('created_at', { ascending: false });
    setMine((data || []).filter((x: any) => new Date(x.expires_at) > new Date()));
  };
  const show = () => { setOpen(true); setMade(null); setErr(''); load(); };
  const create = async () => {
    if (!root.current) return;
    const account = captureAccount();
    setBusy(true); setErr('');
    try {
      const code = newShareCode(), id = newShareId();
      const sealed = await sealShare({ title, html: printableCopy(root.current).innerHTML, at: new Date().toISOString() }, code);
      account.assert();
      if (sealed.length > MAX_SHARE_CHARS) { setErr('This view is too big to share (usually photos). Filter it, or use the table view.'); setBusy(false); return; }
      const { error } = await supabase.from('shared_views').insert({ user_id: account.id, id, label: title, data: sealed, expires_at: new Date(Date.now() + days * 864e5).toISOString() });
      account.assert();
      if (error) { setErr(/shared_views|schema cache|does not exist/i.test(error.message) ? 'Sharing needs one setup step first: run “npx supabase db push --linked” in the project folder.' : 'Couldn’t create the link. Check your internet connection.'); setBusy(false); return; }
      setMade({ link: `${location.origin}/shared#${id}`, code });
      load();
    } catch { setErr('Couldn’t create the link.'); }
    setBusy(false);
  };
  const revoke = async (id: string) => { await supabase.from('shared_views').delete().eq('id', id); load(); };
  return (
    <>
      <button type="button" className="fclear" title="Share this view with a link and a secret code" onClick={show}>🔗 Share</button>
      {open ? (
        <Popup title={`🔗 Share ${title}`} onClose={() => setOpen(false)}>
          {blocked ? <p>This page holds logins or identity documents, so it can’t be shared.</p> : made ? (
            <>
              <p><b>Send these separately</b>, e.g. the link on WhatsApp and the code by call or SMS. The code is shown only now and can’t be recovered.</p>
              <p className="share-val"><span>{made.link}</span> <CopyBtn text={made.link} label="Copy link" /></p>
              <p className="share-val"><b>{made.code}</b> <CopyBtn text={made.code} label="Copy code" /></p>
            </>
          ) : (
            <>
              <p>Anyone with the link <b>and</b> the code sees this view <b>exactly as it looks now</b>: this tab, its filters and any rows you’ve ticked, without logging in. It won’t update later. Numbers hidden on screen stay hidden, but anything you’ve revealed is included, so hide it first.</p>
              <label>Expires after <select value={days} onChange={(e) => setDays(+e.target.value)}>{DAYS.map(([d, l]) => <option key={d} value={d}>{l}</option>)}</select></label>
              <div className="modal-act"><button type="button" className="btn" disabled={busy} onClick={create}>{busy ? 'Locking…' : 'Create link and code'}</button></div>
            </>
          )}
          {err ? <p role="alert" style={{ color: 'var(--rd)' }}>{err}</p> : null}
          {mine.length ? (
            <>
              <h4 style={{ margin: '14px 0 4px' }}>Your active links</h4>
              {mine.map((x) => <div key={x.id} className="row"><span>{x.label} <small className="mu">until {fmtDate(String(x.expires_at).slice(0, 10))}</small></span><button type="button" className="fclear" onClick={() => revoke(x.id)}>Revoke</button></div>)}
            </>
          ) : null}
        </Popup>
      ) : null}
    </>
  );
}
