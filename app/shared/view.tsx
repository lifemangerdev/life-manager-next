'use client';
import { FormEvent, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { openShare } from '@/lib/share';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));

/** The frame's page: the snapshot with this site's styles, in a sandbox with no scripts, so what's shared can't touch this site. */
export const frameDoc = (s: { title: string; html: string; at: string }, styles: string[]) => `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer">${styles.map((h) => `<link rel="stylesheet" href="${esc(h)}">`).join('')}<style>body{display:block;background:#fff;color:#111;margin:16px}.tw{overflow:auto;max-height:none}th,td{position:static!important}</style></head><body><h1 style="font-size:22px;margin:0 0 2px">${esc(s.title)}</h1><p style="color:#666;margin:0 0 14px;font-size:13px">As of ${esc(new Date(s.at).toLocaleString('en-IN'))}</p>${s.html}</body></html>`;

export function SharedView() {
  const [doc, setDoc] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get('code') || '');
    const id = location.hash.slice(1);
    if (!code) return;
    setBusy(true); setErr('');
    try {
      const { data, error } = await supabase.rpc('get_shared_view', { view_id: id });
      if (error || !data) { setErr('This link has expired, was revoked, or isn’t right.'); setBusy(false); return; }
      const open = await openShare(data as string, code);
      if (!open) { setErr('That code isn’t right.'); setBusy(false); return; }
      const styles = [...document.querySelectorAll('link[rel="stylesheet"]')].map((l) => (l as HTMLLinkElement).href);
      setDoc(frameDoc(open, styles));
    } catch { setErr('Couldn’t open it. Check your internet connection.'); }
    setBusy(false);
  };
  if (doc) return <iframe title="Shared view" sandbox="" srcDoc={doc} referrerPolicy="no-referrer" style={{ border: 0, width: '100%', height: '100dvh', display: 'block' }} />;
  return (
    <main className="login-wrap">
      <section className="card login-card">
        <h1 style={{ fontSize: 20, margin: '0 0 6px' }}>🔒 Shared view</h1>
        <p className="mu" style={{ marginTop: 0 }}>Enter the secret code you were given to see it.</p>
        <form onSubmit={submit}>
          <input name="code" aria-label="Secret code" placeholder="XXXX-XXXX-XXXX" autoComplete="off" autoFocus style={{ width: '100%' }} />
          {err ? <p role="alert" style={{ color: 'var(--rd)', margin: '8px 0 0' }}>{err}</p> : null}
          <button className="btn" disabled={busy} style={{ marginTop: 10 }}>{busy ? 'Unlocking…' : 'Open'}</button>
        </form>
      </section>
    </main>
  );
}
