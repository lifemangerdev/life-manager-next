'use client';
import { useState } from 'react';
import { useStore } from '@/lib/store';
import { nameOf, sectionLabelForRecovery } from '@/lib/recovery';
export function Recovery() {
  const { S, restoreDeleted, purgeDeleted, readOnly } = useStore();
  const [open, setOpen] = useState(false), [confirm, setConfirm] = useState('');
  if (readOnly || !restoreDeleted) return null;
  const trash: any[] = S._trash || [], latest = trash.at(-1);
  return <>
    {latest ? <div className="recovery-bar" role="status">Deleted {nameOf(latest.section, latest.row)} <button type="button" className="fclear" onClick={() => restoreDeleted(latest.id)}>Undo</button><button type="button" className="fclear" onClick={() => setOpen(true)}>Deleted items ({trash.length})</button></div> : null}
    {open ? <div className="modal-bg" onClick={() => setOpen(false)}><section className="modal wide" role="dialog" aria-modal="true" aria-labelledby="recovery-title" onClick={(e) => e.stopPropagation()}>
      <h3 id="recovery-title">Deleted items</h3><p className="mu">Restore a record or permanently remove its saved copy. Attached files are kept.</p>
      {trash.length ? [...trash].reverse().map((entry) => <div className="row" key={entry.id}><span><b>{nameOf(entry.section, entry.row)}</b><small className="mu" style={{ display: 'block' }}>{sectionLabelForRecovery(entry.section)} · {new Date(entry.deletedAt).toLocaleString()}</small></span><span><button type="button" className="fclear" onClick={() => restoreDeleted(entry.id)}>Restore</button>{confirm === entry.id ? <><button type="button" className="fclear" onClick={() => { purgeDeleted?.(entry.id); setConfirm(''); }}>Permanently delete</button><button type="button" className="fclear" onClick={() => setConfirm('')}>Cancel</button></> : <button type="button" className="fclear" onClick={() => setConfirm(entry.id)}>Delete forever…</button>}</span></div>) : <p>No deleted items.</p>}
      <button type="button" className="btn" autoFocus onClick={() => setOpen(false)}>Close</button>
    </section></div> : null}
  </>;
}
