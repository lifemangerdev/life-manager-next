'use client';
import { useId, useRef, useState } from 'react';

type DragRow = { id: number; group: string };

/** A handle works with touch, mouse, or Alt+arrow. Drops stay in the source group. */
export function useGroupedRowDrag(onMove: (source: number, target: number) => void) {
  const scope = useId();
  const source = useRef<DragRow | null>(null);
  const [dragging, setDragging] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const start = (id: number, group: string) => {
    source.current = { id, group };
    setDragging(id);
  };
  const end = () => {
    source.current = null;
    setDragging(null);
    setOver(null);
  };
  const accepts = (id: number, group: string) => source.current?.group === group && source.current.id !== id;
  const drop = (id: number, group: string) => {
    if (source.current && accepts(id, group)) onMove(source.current.id, id);
    end();
  };
  const rowAt = (x: number, y: number) => {
    const row = document.elementFromPoint?.(x, y)?.closest<HTMLElement>('[data-row-drag]');
    if (!row || row.dataset.rowDrag !== scope) return;
    const id = Number(row.dataset.dragId), group = row.dataset.dragGroup ?? '';
    if (accepts(id, group)) return { id, group };
  };

  return {
    row: (id: number, group: string) => ({
      'data-row-drag': scope,
      'data-drag-id': id,
      'data-drag-group': group,
      draggable: true,
      onDragStart: (event: React.DragEvent) => {
        start(id, group);
        event.dataTransfer?.setData('text/plain', String(id));
        if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
      },
      onDragOver: (event: React.DragEvent) => {
        if (!accepts(id, group)) return;
        event.preventDefault();
        setOver(id);
      },
      onDragLeave: () => setOver((current) => current === id ? null : current),
      onDrop: (event: React.DragEvent) => {
        if (!accepts(id, group)) return;
        event.preventDefault();
        drop(id, group);
      },
      onDragEnd: end,
    }),
    className: (id: number) => ' dragrow' + (dragging === id ? ' dragging' : '') + (over === id ? ' dragover' : ''),
    handle: (id: number, group: string, name: string, peers: number[], gallery = false) => (
      <button type="button" className={'draghd grouped-row-grip' + (gallery ? ' ghd' : '')}
        aria-label={`Reorder ${name}`} title="Drag to reorder or use Alt+↑ / Alt+↓"
        onClick={(event) => event.stopPropagation()}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.stopPropagation();
          start(id, group);
          event.currentTarget.setPointerCapture?.(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (source.current?.id !== id) return;
          setOver(rowAt(event.clientX, event.clientY)?.id ?? null);
        }}
        onPointerUp={(event) => {
          if (source.current?.id !== id) return;
          const target = rowAt(event.clientX, event.clientY);
          if (target) drop(target.id, target.group); else end();
        }}
        onPointerCancel={end} onLostPointerCapture={end}
        onKeyDown={(event) => {
          if (!event.altKey || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
          event.preventDefault();
          const target = peers[peers.indexOf(id) + (event.key === 'ArrowUp' ? -1 : 1)];
          if (target != null) onMove(id, target);
        }}>⠿</button>
    ),
  };
}
