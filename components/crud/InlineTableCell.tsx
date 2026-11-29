'use client';

import { type ReactNode, type TdHTMLAttributes, useState } from 'react';

export function InlineTableCell({ label, editor, save, onBegin, children, ...cell }: TdHTMLAttributes<HTMLTableCellElement> & {
  label: string;
  editor: ReactNode;
  save?: (form: HTMLFormElement) => void | string | Promise<void | string>;
  onBegin?: () => void;
}) {
  const [active, setActive] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const begin = () => { onBegin?.(); setError(''); setActive(true); };
  return <td {...cell} data-cell-editable={!!save || undefined} title={save ? `Double-click to edit ${label}` : cell.title}
    tabIndex={save && !active ? 0 : undefined}
    onDoubleClick={save ? (e) => {
      e.stopPropagation();
      if (!active && !(e.target as HTMLElement).closest('button, a, input, label, select, textarea')) begin();
    } : undefined}
    onKeyDown={save && !active ? (e) => {
      if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === 'F2')) {
        e.preventDefault();
        begin();
      }
    } : undefined}>
    {active && save ? <form className="table-cell-editor" aria-label={`Edit ${label}`} onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => { if (e.key === 'Escape' && !saving) { e.stopPropagation(); setActive(false); } }}
      onSubmit={async (e) => {
        e.preventDefault();
        if (saving) return;
        setSaving(true);
        try {
          const message = await save(e.currentTarget);
          if (message) setError(message); else setActive(false);
        } catch {
          setError('Could not save. Try again.');
        } finally {
          setSaving(false);
        }
      }}>
      {editor}
      {error ? <div className="cell-edit-error" role="alert">{error}</div> : null}
      <div className="modal-act">
        <button className="btn" disabled={saving}>Save</button>
        <button type="button" className="btn ghost" disabled={saving} onClick={() => setActive(false)}>Cancel</button>
      </div>
    </form> : children}
  </td>;
}
