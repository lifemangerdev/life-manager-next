'use client';
import { useEffect } from 'react';

/**
 * Shown when something on a page crashes. After an update, a tab that was already open can ask for a piece of the old
 * version that's gone (a "chunk" error) — that just needs a reload, so it reloads once by itself. Anything else shows the
 * error (to report) and a Reload button, instead of a blank "Application error".
 */
const isChunkError = (e: Error) => /ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module|Importing a module script failed/i.test(`${e?.name} ${e?.message}`);

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
    if (isChunkError(error)) {
      try {
        if (!sessionStorage.getItem('lifemgr-chunk-reload')) { sessionStorage.setItem('lifemgr-chunk-reload', '1'); location.reload(); }
      } catch { location.reload(); }
    }
  }, [error]);
  return (
    <div style={{ maxWidth: 560, margin: '60px auto', padding: 20, fontFamily: 'system-ui, sans-serif' }}>
      <h2 style={{ marginTop: 0 }}>😕 Something went wrong</h2>
      <p>Reloading usually fixes it. If it keeps happening, send this message to get it fixed:</p>
      <pre style={{ whiteSpace: 'pre-wrap', background: '#f4f4f4', color: '#333', padding: 12, borderRadius: 8, fontSize: 12, maxHeight: 260, overflow: 'auto' }}>{`${error?.name || 'Error'}: ${error?.message || ''}${error?.digest ? `\n(digest ${error.digest})` : ''}\n${String(error?.stack || '').split('\n').slice(0, 6).join('\n')}`}</pre>
      <div style={{ display: 'flex', gap: 8 }}>
        <button onClick={() => { try { sessionStorage.removeItem('lifemgr-chunk-reload'); } catch {} location.reload(); }} style={{ padding: '8px 16px', borderRadius: 8, border: 0, background: '#2f7a5b', color: '#fff', cursor: 'pointer' }}>Reload</button>
        <button onClick={() => reset()} style={{ padding: '8px 16px', borderRadius: 8, border: '1px solid #ccc', background: '#fff', cursor: 'pointer' }}>Try again</button>
      </div>
    </div>
  );
}
