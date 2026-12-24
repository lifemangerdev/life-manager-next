'use client';
import { useRef, useState } from 'react';
import { type NoteExport, downloadNoteDoc, downloadNoteDocx, downloadNotePdf } from '@/lib/noteExport';

/** ⬇️ Download the note open in full-page view as a PDF or a Word document. */
export function NoteDownload({ data }: { data: NoteExport }) {
  const box = useRef<HTMLDetailsElement>(null);
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const run = async (label: string, work: () => Promise<void> | void) => {
    if (busy) return;
    setBusy(label); setMsg('');
    await new Promise((r) => setTimeout(r, 30)); // let "Making…" show before the work starts
    try {
      await work();
      if (box.current) box.current.open = false;
    } catch { setMsg(`Couldn’t make the ${label}. Please try again.`); }
    setBusy('');
  };
  return (
    <details className="xport" ref={box}>
      <summary>⬇️ Download</summary>
      <div className="xport-m">
        <small className="mu">{busy ? `Making the ${busy}…` : 'This note, ready to keep or share.'}</small>
        <button type="button" disabled={!!busy} onClick={() => run('PDF', () => downloadNotePdf(data))}>📕 PDF (.pdf)</button>
        <button type="button" disabled={!!busy} onClick={() => run('.doc file', () => downloadNoteDoc(data))}>📄 Word (.doc)</button>
        <button type="button" disabled={!!busy} onClick={() => run('.docx file', () => downloadNoteDocx(data))}>📘 Word (.docx)</button>
        {msg ? <small role="status" style={{ color: 'var(--rd)', maxWidth: 240 }}>{msg}</small> : null}
      </div>
    </details>
  );
}
