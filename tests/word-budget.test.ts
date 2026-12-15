import { expect, it } from 'vitest';
import { syncWordBudget, wordBudgetAttachmentIds } from '@/lib/wordBudget';

it('creates one linked Budget item and syncs only changed Word fields', () => {
  const photo = { id: 'word-7-photo' };
  const word = { id: 7, word: 'Headphones', notes: 'For study', inBudget: true, photo, pics: [{ id: 'extra' }] };
  const existing = { id: 7, name: 'Keyboard' };
  const state = { bud: [existing] };
  expect(syncWordBudget(state, { ...word, inBudget: false })).toBe(state);

  const added = syncWordBudget(state, word);
  expect(added.bud).toHaveLength(2);
  expect(added.bud[1]).toMatchObject({ id: 8, wordId: '7', name: 'Headphones', notes: 'For study', photo, pics: word.pics });
  const withPrice = { bud: [existing, { ...added.bud[1], lim: 2500 }] };
  const edited = syncWordBudget(withPrice, { ...word, word: 'Study headphones', photo: null }, word);
  expect(edited.bud[1]).toMatchObject({ name: 'Study headphones', photo: null, notes: 'For study', lim: 2500 });
  expect(syncWordBudget(edited, { ...word, inBudget: false }, word)).toBe(edited);
  expect(syncWordBudget(edited, word, { ...word, inBudget: false }).bud).toHaveLength(2);
  expect(syncWordBudget({ bud: [] }, { ...word, photo: null }, word).bud).toEqual([]);
});

it('keeps uploaded attachments available to a deleted Budget item that may be restored', () => {
  const word = { photo: { id: 'cover' }, pics: [{ id: 'private' }] };
  const data: Record<string, any[]> = { _trash: [{ section: 'bud', row: { photo: word.photo } }] };
  expect([...wordBudgetAttachmentIds(key => data[key] || [], 'word', word)]).toEqual(['cover']);
});
