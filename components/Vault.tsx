'use client';
import { FormEvent, ReactNode, useState } from 'react';
import { useStore } from '@/lib/store';
import { Card } from './ui';

const MIN = 10;

/** Asks for the passphrase before showing a page with passwords or ID numbers. */
export function VaultGate({ children }: { children: ReactNode }) {
  const { vault, vaultUnlock } = useStore();
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  if (vault !== 'locked') return <>{children}</>;
  const go = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const secret = String(new FormData(e.currentTarget).get('secret') || '');
    if (!secret) return;
    setBusy(true); setErr('');
    const ok = await vaultUnlock(secret).catch(() => false);
    setBusy(false);
    if (!ok) setErr('That isn’t the passphrase or recovery code.');
  };
  return (
    <Card title="🔒 Locked">
      <form onSubmit={go}>
        <p className="mu" style={{ marginTop: 0, fontSize: 13, gridColumn: '1 / -1' }}>Passwords and ID numbers are encrypted. Enter your passphrase, or your recovery code if you’ve forgotten it.</p>
        <label>🔑 Passphrase or recovery code<input name="secret" type="password" autoFocus autoComplete="off" /></label>
        {err ? <p role="alert" style={{ color: 'var(--rd)', margin: 0, gridColumn: '1 / -1' }}>{err}</p> : null}
        <div className="modal-act" style={{ gridColumn: '1 / -1' }}><button className="btn" disabled={busy}>{busy ? 'Unlocking…' : 'Unlock'}</button></div>
      </form>
    </Card>
  );
}

/** Settings › 🔐 Encryption: turn it on (showing the recovery code once), lock now, change the passphrase. */
export function VaultSettings() {
  const { vault, vaultSetup, vaultLock, vaultChange } = useStore();
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState('');
  const [saved, setSaved] = useState(false);
  const read = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget), a = String(fd.get('a') || ''), b = String(fd.get('b') || '');
    setNote('');
    if (a.length < MIN) { setErr(`Use at least ${MIN} characters. A few random words is best; a short PIN could be guessed.`); return null; }
    if (a !== b) { setErr('The two passphrases don’t match.'); return null; }
    setErr('');
    return a;
  };
  const start = async (e: FormEvent<HTMLFormElement>) => {
    const a = read(e);
    if (!a) return;
    setBusy(true);
    try { setCode(await vaultSetup(a)); } catch (x: any) { setErr(x?.message || 'Could not turn encryption on.'); }
    setBusy(false);
  };
  const change = async (e: FormEvent<HTMLFormElement>) => {
    const form = e.currentTarget, a = read(e);
    if (!a) return;
    setBusy(true);
    try { await vaultChange(a); form.reset(); setNote('Passphrase changed ✓ Your recovery code still works.'); } catch (x: any) { setErr(x?.message || 'Could not change it.'); }
    setBusy(false);
  };
  const fields = (
    <>
      <label>🔑 Passphrase<input name="a" type="password" autoComplete="new-password" /></label>
      <label>🔑 Again<input name="b" type="password" autoComplete="new-password" /></label>
    </>
  );
  return (
    <Card title="🔐 Encryption">
      <p className="mu" style={{ marginTop: 0, fontSize: 13 }}>Encrypts <b>passwords</b> and <b>ID numbers</b> (Aadhaar, PAN, Voter ID, birth certificate, licence, passport, custom documents) on this device before they’re saved, in your account and in backups. Bank details, CVVs and uploaded photos of documents are not encrypted.</p>
      {code && !saved ? (
        <div role="alert">
          <p><b>Write down your recovery code now.</b> It’s shown only this once. If you forget your passphrase and lose this code, those values can’t be recovered by anyone.</p>
          <p style={{ fontFamily: 'monospace', fontSize: 16, userSelect: 'all' }}>{code}</p>
          <button type="button" className="btn" onClick={() => { setSaved(true); setCode(''); }}>I’ve saved it</button>
        </div>
      ) : vault === 'off' ? (
        <form onSubmit={start}>
          <p style={{ fontSize: 13, gridColumn: '1 / -1' }}>⚠️ Close the app on your other tabs and devices first, and take a backup. Forgetting both the passphrase and the recovery code means losing these values for good.</p>
          {fields}
          <div className="modal-act" style={{ gridColumn: '1 / -1' }}><button className="btn" disabled={busy}>{busy ? 'Turning on…' : 'Turn on encryption'}</button></div>
        </form>
      ) : vault === 'locked' ? (
        <p>🔒 Locked. Open Passwords or Docs to unlock.</p>
      ) : (
        <>
          <p>🔓 Unlocked until you lock it, reload or log out. <button type="button" className="fclear" onClick={() => vaultLock()}>🔒 Lock now</button></p>
          <h4 style={{ margin: '12px 0 4px' }}>Change passphrase</h4>
          <form onSubmit={change}>
            {fields}
            <div className="modal-act" style={{ gridColumn: '1 / -1' }}><button className="btn" disabled={busy}>Change passphrase</button></div>
          </form>
        </>
      )}
      {err ? <p role="alert" style={{ color: 'var(--rd)', margin: '8px 0 0' }}>{err}</p> : null}
      {note ? <p role="status" style={{ margin: '8px 0 0' }}>{note}</p> : null}
    </Card>
  );
}
