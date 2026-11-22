'use client';
import { useState } from 'react';
import { useStore } from '@/lib/store';
import { nameOf, sectionLabelForRecovery } from '@/lib/recovery';
/** 🗑️ ⚙️ Settings › Deleted items: restore a deleted record, or remove its saved copy for good (no bar over the pages) */
export function Recovery() {
  const { S, restoreDeleted, purgeDeleted, readOnly } = useStore();
  const [open, setOpen] = useState(false), [confirm, setConfirm] = useState('');
  if (readOnly || !restoreDeleted) return null;
  const trash: any[] = S._trash || [], latest = trash.at(-1);
  return <>
    <p className="mu" style={{ marginTop: 0 }}>{latest ? <>Last deleted: <b>{nameOf(latest.section, latest.row)}</b> <button type="button" className="fclear" onClick={() => restoreDeleted(latest.id)}>↶ Restore it</button></> : 'Nothing deleted.'}</p>
    <button type="button" className="btn" disabled={!trash.length} onClick={() => setOpen(true)}>🗑️ Deleted items ({trash.length})</button>
    {open ? <div className="modal-bg" onClick={() => setOpen(false)}><section className="modal wide" role="dialog" aria-modal="true" aria-labelledby="recovery-title" onClick={(e) => e.stopPropagation()}>
      <h3 id="recovery-title">Deleted items</h3><p className="mu">Restore a record or permanently remove its saved copy. Attached files are kept.</p>
      {trash.length ? [...trash].reverse().map((entry) => <div className="row" key={entry.id}><span><b>{nameOf(entry.section, entry.row)}</b><small className="mu" style={{ display: 'block' }}>{sectionLabelForRecovery(entry.section)} · {new Date(entry.deletedAt).toLocaleString()}</small></span><span><button type="button" className="fclear" onClick={() => restoreDeleted(entry.id)}>Restore</button>{confirm === entry.id ? <><button type="button" className="fclear" onClick={() => { purgeDeleted?.(entry.id); setConfirm(''); }}>Permanently delete</button><button type="button" className="fclear" onClick={() => setConfirm('')}>Cancel</button></> : <button type="button" className="fclear" onClick={() => setConfirm(entry.id)}>Delete forever…</button>}</span></div>) : <p>No deleted items.</p>}
      <button type="button" className="btn" autoFocus onClick={() => setOpen(false)}>Close</button>
    </section></div> : null}
  </>;
}
