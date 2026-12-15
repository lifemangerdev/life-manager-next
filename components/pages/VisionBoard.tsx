'use client';

import { type DragEvent, type FormEvent, type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { captureAccount } from '@/lib/accountSession';
import { attDB, shrinkImage, useStore } from '@/lib/store';
import { AttImg } from '../Crud';

const KEY = 'visionBoard';
const CARD_WIDTH = 220;
const CARD_GAP = 20;
const ROW_HEIGHT = 350;
const MIN_WIDTH = 150;
const MAX_WIDTH = 560;
const EDGE = 16;

type Placement = { x: number; y: number; width: number };
type BoardCard = {
  id: number;
  owner: string;
  title: string;
  notes: string;
  photo?: { id: string; name: string; type: string };
  placement?: Placement;
};
type LocatedCard = BoardCard & { placement: Placement };
type Pan = { pointerId: number; x: number; y: number; left: number; top: number };
type Gesture = { cardId: number; pointerId: number; mode: 'move' | 'resize'; x: number; y: number; start: Placement };

const gridPlacement = (index: number): Placement => ({
  x: EDGE + index % 3 * (CARD_WIDTH + CARD_GAP),
  y: EDGE + Math.floor(index / 3) * ROW_HEIGHT,
  width: CARD_WIDTH,
});
const nextPlacement = (cards: LocatedCard[]): Placement => {
  const slots = cards.length + 1;
  for (let i = 0; i < slots; i++) {
    const spot = gridPlacement(i);
    if (!cards.some(({ placement: p }) => p.x < spot.x + spot.width + CARD_GAP && p.x + p.width + CARD_GAP > spot.x
      && p.y < spot.y + ROW_HEIGHT && p.y + ROW_HEIGHT > spot.y)) return spot;
  }
  return { ...gridPlacement(0), y: Math.max(0, ...cards.map(({ placement }) => placement.y)) + ROW_HEIGHT };
};
const newId = () => Number.parseInt(crypto.randomUUID().replaceAll('-', '').slice(0, 13), 16);
const isImage = (file: File) => file.type.startsWith('image/');

async function storePhoto(file: File, account: ReturnType<typeof captureAccount>) {
  const { data } = await shrinkImage(file);
  account.assert();
  const photo = { id: `vision-${crypto.randomUUID()}`, name: file.name || 'Pasted photo', type: 'image/jpeg' };
  await attDB.put({ ...photo, data });
  account.assert();
  return photo;
}

export function VisionBoard({ owner }: { owner: string }) {
  const { list, add, patch, del, readOnly } = useStore();
  const cards = (list(KEY) as BoardCard[]).filter((card) => card.owner === owner)
    .map((card, index): LocatedCard => ({ ...card, placement: card.placement || gridPlacement(index) }));
  const [editing, setEditing] = useState<BoardCard | 'new' | null>(null);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState<'png' | 'pdf' | null>(null);
  const [error, setError] = useState('');
  const [removePhoto, setRemovePhoto] = useState(false);
  const [pastedPhoto, setPastedPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<{ id: number; placement: Placement } | null>(null);
  const [hand, setHand] = useState(false);
  const [panning, setPanning] = useState(false);
  const pan = useRef<Pan | null>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const gesture = useRef<Gesture | null>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLElement>(null);
  const current = editing === 'new' ? null : editing;

  const open = (card: typeof editing) => {
    setError('');
    setRemovePhoto(false);
    setPastedPhoto(null);
    setEditing(card);
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy.current || readOnly) return;
    const fields = new FormData(event.currentTarget);
    const title = String(fields.get('title') || '').trim();
    const notes = String(fields.get('notes') || '').trim();
    const uploaded = fields.get('photo') as File | null;
    const file = pastedPhoto || (uploaded?.size ? uploaded : null);
    if (!title) { setError('Enter a title.'); return; }
    if (file && !isImage(file)) { setError('Choose an image file.'); return; }

    setError('');
    busy.current = true;
    setSaving(true);
    const account = captureAccount();
    try {
      const photo = file ? await storePhoto(file, account) : removePhoto ? undefined : current?.photo;
      account.assert();
      if (current) patch(KEY, current.id, { title, notes, photo });
      else add(KEY, { id: newId(), owner, title, notes, photo, placement: nextPlacement(cards) });
      open(null);
    } catch {
      setError('Could not save the card. Try again.');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  const addPhotos = async (files: File[], drop?: Placement) => {
    if (!files.length || busy.current || readOnly) return;
    const account = captureAccount();
    const placed = [...cards];
    setError('');
    busy.current = true;
    setSaving(true);
    let failed = 0;
    try {
      for (const [index, file] of files.entries()) {
        try {
          const photo = await storePhoto(file, account);
          const placement = drop ? { ...drop, x: drop.x + index * CARD_GAP, y: drop.y + index * CARD_GAP } : nextPlacement(placed);
          const card = { id: newId(), owner, title: file.name.replace(/\.[^.]+$/, '').trim() || 'Pasted photo', notes: '', photo, placement };
          add(KEY, card);
          placed.push(card);
        } catch {
          if (!account.current()) break;
          failed++;
        }
      }
      if (failed) setError(failed === files.length ? 'Could not add the photos. Try again.' : 'Some photos could not be added.');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };
  const pasteHandler = useRef<(event: ClipboardEvent) => void>(() => {});
  pasteHandler.current = (event) => {
    if (readOnly || busy.current || event.defaultPrevented) return;
    const insideBoard = event.target instanceof Node && board.current?.contains(event.target);
    if (!insideBoard && event.target !== document.body && event.target !== document) return;
    const files = Array.from(event.clipboardData?.files || []).filter(isImage);
    if (!files.length) {
      for (const item of Array.from(event.clipboardData?.items || [])) {
        if (item.kind !== 'file') continue;
        const file = item.getAsFile();
        if (file && isImage(file)) files.push(file);
      }
    }
    if (!files.length) return;
    event.preventDefault();
    if (editing) {
      setPastedPhoto(files[0]);
      setRemovePhoto(false);
    } else void addPhotos(files);
  };
  useEffect(() => {
    const paste = (event: ClipboardEvent) => pasteHandler.current(event);
    document.addEventListener('paste', paste);
    return () => document.removeEventListener('paste', paste);
  }, []);

  const dropPhotos = (event: DragEvent<HTMLDivElement>) => {
    if (readOnly || !event.dataTransfer.types.includes('Files')) return;
    event.preventDefault();
    const files = Array.from(event.dataTransfer.files).filter(isImage);
    const bounds = event.currentTarget.getBoundingClientRect();
    void addPhotos(files, { x: Math.max(0, Math.round(event.clientX - bounds.left)), y: Math.max(0, Math.round(event.clientY - bounds.top)), width: CARD_WIDTH });
  };

  const moved = (start: Placement, mode: Gesture['mode'], dx: number, dy: number): Placement => mode === 'move'
    ? { ...start, x: Math.max(0, Math.round(start.x + dx)), y: Math.max(0, Math.round(start.y + dy)) }
    : { ...start, width: Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(start.width + dx))) };
  const startGesture = (event: PointerEvent<HTMLButtonElement>, card: LocatedCard, mode: Gesture['mode']) => {
    if (event.button !== 0 || gesture.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = { cardId: card.id, pointerId: event.pointerId, mode, x: event.clientX, y: event.clientY, start: card.placement };
  };
  const moveGesture = (event: PointerEvent<HTMLButtonElement>) => {
    const active = gesture.current;
    if (!active || active.pointerId !== event.pointerId) return;
    const placement = moved(active.start, active.mode, event.clientX - active.x, event.clientY - active.y);
    setPreview({ id: active.cardId, placement });
  };
  const endGesture = (event: PointerEvent<HTMLButtonElement>, savePlacement: boolean) => {
    const active = gesture.current;
    if (!active || active.pointerId !== event.pointerId) return;
    gesture.current = null;
    setPreview(null);
    if (!savePlacement) return;
    const placement = moved(active.start, active.mode, event.clientX - active.x, event.clientY - active.y);
    if (placement.x !== active.start.x || placement.y !== active.start.y || placement.width !== active.start.width) patch(KEY, active.cardId, { placement });
  };
  const keyboardMove = (event: KeyboardEvent<HTMLButtonElement>, card: LocatedCard, mode: Gesture['mode']) => {
    const delta: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const direction = delta[event.key];
    if (!direction || (mode === 'resize' && !direction[0])) return;
    event.preventDefault();
    const step = event.shiftKey ? 40 : 10;
    patch(KEY, card.id, { placement: moved(card.placement, mode, direction[0] * step, direction[1] * step) });
  };
  const handle = (card: LocatedCard, mode: Gesture['mode']) => ({
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => startGesture(event, card, mode),
    onPointerMove: moveGesture,
    onPointerUp: (event: PointerEvent<HTMLButtonElement>) => endGesture(event, true),
    onPointerCancel: (event: PointerEvent<HTMLButtonElement>) => endGesture(event, false),
    onLostPointerCapture: (event: PointerEvent<HTMLButtonElement>) => endGesture(event, false),
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => keyboardMove(event, card, mode),
  });
  const startPan = (event: PointerEvent<HTMLDivElement>) => {
    const view = viewport.current;
    if (!hand || !view || pan.current || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    pan.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, left: view.scrollLeft, top: view.scrollTop };
    setPanning(true);
  };
  const movePan = (event: PointerEvent<HTMLDivElement>) => {
    const active = pan.current;
    const view = viewport.current;
    if (!active || active.pointerId !== event.pointerId || !view) return;
    view.scrollLeft = active.left + active.x - event.clientX;
    view.scrollTop = active.top + active.y - event.clientY;
  };
  const endPan = (event: PointerEvent<HTMLDivElement>) => {
    if (pan.current?.pointerId !== event.pointerId) return;
    pan.current = null;
    setPanning(false);
  };
  const [fullPage, setFullPage] = useState(false);
  useEffect(() => {
    if (!fullPage) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const exit = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) setFullPage(false);
    };
    window.addEventListener('keydown', exit);
    return () => {
      window.removeEventListener('keydown', exit);
      document.body.style.overflow = overflow;
    };
  }, [fullPage]);

  const boardKeys = (event: KeyboardEvent<HTMLDivElement>) => {
    const view = viewport.current;
    if (!hand || !view || event.target !== event.currentTarget) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      const active = pan.current;
      pan.current = null;
      if (active && event.currentTarget.hasPointerCapture(active.pointerId)) event.currentTarget.releasePointerCapture(active.pointerId);
      setPanning(false);
      setHand(false);
      return;
    }
    const direction: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const delta = direction[event.key];
    if (!delta) return;
    event.preventDefault();
    const step = event.shiftKey ? 160 : 40;
    view.scrollLeft += delta[0] * step;
    view.scrollTop += delta[1] * step;
  };
  const download = async (format: 'png' | 'pdf') => {
    if (!canvas.current || !cards.length || busy.current || preview) return;
    const account = captureAccount();
    const copy = canvas.current.cloneNode(true) as HTMLElement;
    const elements = [...copy.querySelectorAll<HTMLElement>('.vision-board-card')];
    copy.querySelectorAll('.vision-board-card-tools, button').forEach((element) => element.remove());
    busy.current = true;
    setExporting(format);
    setError('');
    try {
      await Promise.all(cards.map(async (card, index) => {
        if (!card.photo) return;
        const original = elements[index]?.querySelector<HTMLElement>('.vision-board-image');
        if (!original) throw new Error('Missing photo.');
        const attachment = await attDB.get(card.photo.id);
        account.assert();
        if (!attachment?.data) throw new Error('Missing photo.');
        const image = document.createElement('img');
        image.className = 'vision-board-image';
        image.alt = card.title;
        image.src = attachment.data;
        original.replaceWith(image);
      }));
      const { downloadCanvasBoard } = await import('@/lib/export');
      account.assert();
      await downloadCanvasBoard(copy, 'Vision Board', format, account.assert);
    } catch {
      setError(`Could not download the ${format === 'png' ? 'photo' : 'PDF'}. Try again when all board photos are available.`);
    } finally {
      busy.current = false;
      setExporting(null);
    }
  };
  const shown = cards.map((card) => preview?.id === card.id ? { ...card, placement: preview.placement } : card);
  const width = Math.max(740, ...shown.map(({ placement }) => placement.x + placement.width + 80));
  const height = Math.max(440, ...shown.map(({ placement }) => placement.y + Math.max(ROW_HEIGHT, placement.width * .75 + 170)));

  const content = (
    <section ref={board} className={fullPage ? "vision-board vision-board-full" : "vision-board"} aria-label="Vision board">
      <div className="vision-board-heading">
        <h3>🖼️ Vision board</h3>
        <div className="vision-board-actions">
          <button type="button" className="fclear" onClick={() => setFullPage(!fullPage)}>
            {fullPage ? '🗗 Exit full page' : '⛶ Full page'}
          </button>
          <button type="button" className="fclear vision-board-hand" aria-pressed={hand} title="Drag the canvas to pan, or use the arrow keys while the canvas is focused"
            onClick={() => {
              setHand(!hand);
              if (!hand) canvas.current?.focus({ preventScroll: true });
            }}>✋ Hand tool</button>
          {cards.length ? <>
            <button type="button" className="fclear" disabled={saving || !!exporting || !!preview} onClick={() => void download('png')}>Download photo</button>
            <button type="button" className="fclear" disabled={saving || !!exporting || !!preview} onClick={() => void download('pdf')}>Download PDF</button>
          </> : null}
          {!readOnly && !editing && <button type="button" className="btn" disabled={saving || !!exporting} onClick={() => open('new')}>＋ Add card</button>}
        </div>
      </div>
      {!readOnly && editing && (
        <form className="card stmt" onSubmit={save}>
          <label>Title<input name="title" required defaultValue={current?.title} /></label>
          <label>Notes<textarea name="notes" rows={3} defaultValue={current?.notes} /></label>
          <label>{current?.photo ? 'Replace image' : 'Image'}<input name="photo" type="file" accept="image/*" onChange={() => setPastedPhoto(null)} /></label>
          <span className="mu">Choose or paste a photo while editing this card.</span>
          {pastedPhoto && <span className="mu">Pasted image ready to save</span>}
          {current?.photo && (
            <label className="vision-board-remove"><input type="checkbox" checked={removePhoto} onChange={(event) => setRemovePhoto(event.target.checked)} /> Remove current image</label>
          )}
          <div className="vision-board-actions">
            <button className="btn" disabled={saving}>{saving ? 'Saving…' : 'Save card'}</button>
            <button type="button" className="fclear" disabled={saving} onClick={() => open(null)}>Cancel</button>
            {current && <button type="button" className="fclear" disabled={saving} onClick={() => {
              if (window.confirm(`Delete “${current.title}”? You can restore it from Deleted items.`)) {
                del(KEY, current.id);
                open(null);
              }
            }}>Delete card</button>}
          </div>
        </form>
      )}
      {!readOnly && <p className="mu vision-board-help">Paste or drop photos onto the canvas to create cards. Edit a card to paste or choose its photo. Drag a card’s move handle to place it anywhere, or drag its corner to resize it.</p>}
      {saving && !editing && <p role="status">Adding photos…</p>}
      {exporting && <p role="status">Preparing {exporting === 'png' ? 'photo' : 'PDF'}…</p>}
      {error && <p role="alert">{error}</p>}
      <div ref={viewport} className="vision-board-viewport">
        <div ref={canvas} className={`vision-board-canvas${hand ? ' hand' : ''}${panning ? ' panning' : ''}`} role="region" aria-label="Vision board canvas" tabIndex={0}
          style={{ minWidth: width, minHeight: height }}
          onPointerDownCapture={startPan}
          onPointerMove={movePan}
          onPointerUp={endPan}
          onPointerCancel={endPan}
          onLostPointerCapture={endPan}
          onKeyDown={boardKeys}
          onClickCapture={(event) => { if (hand && event.detail > 0) event.stopPropagation(); }}
          onClick={(event) => { if (event.target === event.currentTarget) canvas.current?.focus(); }}
          onDragStart={(event) => { if (hand) event.preventDefault(); }}
          onDragOver={(event) => { if (!readOnly && event.dataTransfer.types.includes('Files')) event.preventDefault(); }}
          onDrop={dropPhotos}>
          {!shown.length && readOnly && <p className="mu vision-board-empty">No cards yet.</p>}
          {shown.map((card) => (
            <article className={`card vision-board-card${preview?.id === card.id ? ' moving' : ''}`} key={card.id}
              style={{ left: card.placement.x, top: card.placement.y, width: card.placement.width }}>
              {(!readOnly || card.photo) && <div className="vision-board-card-tools">
                {!readOnly && <button type="button" className="x vision-board-move" aria-label={`Move ${card.title}`} title="Drag to move or use the arrow keys" {...handle(card, 'move')}>⠿</button>}
                {!readOnly && <button type="button" className="fclear" aria-label={`Edit ${card.title}`} disabled={saving || !!editing} onClick={() => open(card)}>Edit</button>}
                {card.photo && <button type="button" className="fclear" aria-label={`View ${card.title} full size`} title="View full size" onClick={(event) => {
                  event.stopPropagation();
                  event.currentTarget.closest('article')?.querySelector<HTMLImageElement>('.vision-board-image')?.click();
                }}>⛶</button>}
              </div>}
              {card.photo && <AttImg att={card.photo} alt={card.title} className="vision-board-image" />}
              <div className="vision-board-caption">
                <h4>{card.title}</h4>
                {card.notes && <p>{card.notes}</p>}
              </div>
              {!readOnly && <button type="button" className="x vision-board-resize" aria-label={`Resize ${card.title}`}
                title="Drag to resize or use the left and right arrow keys" {...handle(card, 'resize')}>⤡</button>}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
  return fullPage && typeof document !== 'undefined' ? createPortal(content, document.body) : content;
}
