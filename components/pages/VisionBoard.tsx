'use client';

import { FormEvent, useState } from 'react';
import { captureAccount } from '@/lib/accountSession';
import { attDB, shrinkImage, useStore } from '@/lib/store';
import { AttImg } from '../Crud';

const KEY = 'visionBoard';

type BoardCard = {
  id: number;
  owner: string;
  title: string;
  notes: string;
  photo?: { id: string; name: string; type: string };
};

export function VisionBoard({ owner }: { owner: string }) {
  const { list, add, patch, del, readOnly } = useStore();
  const cards = (list(KEY) as BoardCard[]).filter((card) => card.owner === owner);
  const [editing, setEditing] = useState<BoardCard | 'new' | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [removePhoto, setRemovePhoto] = useState(false);
  const current = editing === 'new' ? null : editing;

  const open = (card: typeof editing) => {
    setError('');
    setRemovePhoto(false);
    setEditing(card);
  };

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving || readOnly) return;
    const fields = new FormData(event.currentTarget);
    const title = String(fields.get('title') || '').trim();
    const notes = String(fields.get('notes') || '').trim();
    const file = fields.get('photo') as File | null;
    if (!title) { setError('Enter a title.'); return; }
    if (file?.size && !file.type.startsWith('image/')) { setError('Choose an image file.'); return; }

    setError('');
    setSaving(true);
    const account = captureAccount();
    try {
      let photo = removePhoto ? undefined : current?.photo;
      if (file?.size) {
        const { data } = await shrinkImage(file);
        account.assert();
        photo = { id: `vision-${crypto.randomUUID()}`, name: file.name, type: 'image/jpeg' };
        await attDB.put({ ...photo, data });
      }
      account.assert();
      if (current) patch(KEY, current.id, { title, notes, photo });
      else add(KEY, { id: Number.parseInt(crypto.randomUUID().replaceAll('-', '').slice(0, 13), 16), owner, title, notes, photo });
      open(null);
    } catch {
      setError('Could not save the card. Try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="vision-board" aria-label="Vision board">
      <div className="vision-board-heading">
        <h3>🖼️ Vision board</h3>
        {!readOnly && !editing && <button type="button" className="btn" onClick={() => open('new')}>＋ Add card</button>}
      </div>
      {!readOnly && editing && (
        <form className="card stmt" onSubmit={save}>
          <label>Title<input name="title" required defaultValue={current?.title} /></label>
          <label>Notes<textarea name="notes" rows={3} defaultValue={current?.notes} /></label>
          <label>{current?.photo ? 'Replace image' : 'Image'}<input name="photo" type="file" accept="image/*" /></label>
          {current?.photo && (
            <label className="vision-board-remove"><input type="checkbox" checked={removePhoto} onChange={(event) => setRemovePhoto(event.target.checked)} /> Remove current image</label>
          )}
          {error && <p role="alert">{error}</p>}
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
      {!cards.length && !editing && <p className="mu">{readOnly ? 'No cards yet.' : 'Add an image or write down something you want to work toward.'}</p>}
      <div className="vision-board-grid">
        {cards.map((card) => (
          <article className="card vision-board-card" key={card.id}>
            {card.photo && <AttImg att={card.photo} alt={card.title} className="vision-board-image" />}
            <div className="vision-board-caption">
              <h4>{card.title}</h4>
              {card.notes && <p>{card.notes}</p>}
              {!readOnly && <button type="button" className="fclear" aria-label={`Edit ${card.title}`} disabled={!!editing} onClick={() => open(card)}>Edit</button>}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
