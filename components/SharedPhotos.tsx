'use client';
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { captureAccount } from '@/lib/accountSession';
import { useScope } from '@/lib/scope';
import { photoDB, shrinkImage } from '@/lib/store';
import { today } from '@/lib/util';
import { Popup } from './ui';

type SharedPhoto = { id: string; size: number; type: string };
const SharePhotos = registerPlugin<{
  pending(): Promise<{ photos: SharedPhoto[] }>;
  read(input: { id: string; offset: number }): Promise<{ data: string }>;
  discard(input: { ids: string[] }): Promise<void>;
  addListener(event: 'photosShared', listener: (event: { failed: number }) => void): Promise<PluginListenerHandle>;
}>('SharePhotos');

export function SharedPhotos({ go }: { go: (tab: string, sub: string) => void }) {
  const scope = useScope();
  const [photos, setPhotos] = useState<SharedPhoto[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [failed, setFailed] = useState(0);
  const active = useRef(false);
  const refresh = useCallback(async () => {
    const next = await SharePhotos.pending();
    if (active.current) setPhotos(next.photos);
  }, []);

  useEffect(() => {
    if (Capacitor.getPlatform() !== 'android' || !Capacitor.isPluginAvailable('SharePhotos')) return;
    active.current = true;
    const subscription = SharePhotos.addListener('photosShared', (event) => {
      if (!active.current) return;
      setFailed(event.failed);
      setStatus('');
      void refresh().catch(() => setStatus('Could not open the shared photos. Try sharing them again.'));
    });
    void subscription.then(refresh).catch(() => setStatus('Could not open the shared photos. Try sharing them again.'));
    return () => {
      active.current = false;
      void subscription.then((listener) => listener.remove()).catch(() => {});
    };
  }, [refresh]);

  const intoPhotos = async () => {
    const account = captureAccount();
    if (busy || !account.id) return;
    const share = scope === 'work' ? 'Work' : 'Personal';
    const date = today();
    setBusy(true);
    setStatus('');
    let added = 0;
    let missed = 0;
    try {
      for (const photo of photos) {
        account.assert();
        try {
          const bytes = new Uint8Array(photo.size);
          for (let offset = 0; offset < bytes.length;) {
            const { data } = await SharePhotos.read({ id: photo.id, offset });
            const chunk = atob(data);
            if (!chunk.length || offset + chunk.length > bytes.length) throw new Error('Incomplete shared photo');
            for (let i = 0; i < chunk.length; i++) bytes[offset + i] = chunk.charCodeAt(i);
            offset += chunk.length;
          }
          const file = new File([bytes], 'Shared photo', { type: photo.type });
          const resized = await shrinkImage(file);
          account.assert();
          await photoDB.put({ id: Number(photo.id), date, album: 'General', share, caption: '', tags: [], ...resized });
          await SharePhotos.discard({ ids: [photo.id] });
          added++;
        } catch {
          if (!account.current()) break;
          missed++;
        }
      }
      if (!account.current() || !active.current) return;
      if (added) window.dispatchEvent(new Event('lm-shared-photos-added'));
      const totalFailed = missed + failed;
      setStatus([
        added ? `${added} photo${added === 1 ? '' : 's'} added to Photos → General.` : '',
        totalFailed ? `${totalFailed} photo${totalFailed === 1 ? '' : 's'} could not be added.` : '',
      ].filter(Boolean).join(' '));
      setFailed(0);
      if (added && !missed) go('photos', 'x');
      await refresh();
    } catch {
      if (active.current && account.current()) setStatus('Could not refresh shared photos. Try again.');
    } finally {
      if (active.current) setBusy(false);
    }
  };

  const cancel = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await SharePhotos.discard({ ids: photos.map((photo) => photo.id) });
      setFailed(0);
      setStatus('');
      await refresh();
    } catch {
      if (active.current) setStatus('Could not discard the shared photos. Try again.');
    } finally {
      if (active.current) setBusy(false);
    }
  };

  if (!photos.length) {
    const message = status || (failed ? 'Could not open the shared photos. Try sharing them again.' : '');
    return message ? <div className="paste-toast" role="status">{message}
      {' '}<button type="button" className="fclear" onClick={() => { setStatus(''); setFailed(0); }}>Dismiss</button>
    </div> : null;
  }

  return <Popup title="Import shared photos" onClose={() => { void cancel(); }}>
    <p>Add {photos.length} {photos.length === 1 ? 'photo' : 'photos'} to Photos → General{scope === 'work' ? ' (Work)' : ''}?</p>
    {failed ? <p role="status">{failed} {failed === 1 ? 'photo' : 'photos'} could not be opened.</p> : null}
    {status ? <p role="status">{status}</p> : null}
    <div className="modal-act">
      <button type="button" className="fclear" disabled={busy} onClick={() => { void cancel(); }}>Cancel</button>
      <button type="button" className="btn" disabled={busy} onClick={() => { void intoPhotos(); }}>{busy ? 'Working…' : 'Add to Photos'}</button>
    </div>
  </Popup>;
}
