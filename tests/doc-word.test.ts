import { expect, it } from 'vitest';
import { C } from '@/lib/config';
import { DOC_WORD_LABEL, syncDocWord } from '@/lib/docWord';

it('asks whether to add the document to Words on every document form', () => {
  for (const key of ['cdoc', 'adh', 'pan', 'vid', 'bcert', 'dlc', 'psp', 'msh']) {
    expect(C[key].f.find(field => field.n === 'inWords')).toMatchObject({ l: DOC_WORD_LABEL, t: 'checkbox' });
  }
});

it('creates a linked Word and updates only its shared details while enabled', () => {
  const state = { word: [{ id: 8, word: 'Existing item', meaning: 'Existing study notes' }] };
  const doc = { id: 8, title: 'Warranty', notes: 'Keep the receipt', tags: ['Home'], inWords: true };
  expect(syncDocWord(state, 'cdoc', { ...doc, inWords: false })).toBe(state);

  const added = syncDocWord(state, 'cdoc', doc);
  expect(added.word).toHaveLength(2);
  expect(added.word[0]).toBe(state.word[0]);
  expect(added.word[1]).toMatchObject({
    id: 9, docSource: 'cdoc:8', word: 'Warranty', notes: 'Keep the receipt',
    tags: ['Home'], status: 'Not started',
  });

  added.word[1].meaning = 'Protection against defects';
  const edit = { ...doc, title: 'Appliance warranty', notes: '' };
  const updated = syncDocWord(added, 'cdoc', edit, doc);
  expect(updated.word[1]).toMatchObject({
    id: 9, word: 'Appliance warranty', notes: '', meaning: 'Protection against defects',
  });
  const unticked = { ...edit, inWords: false };
  expect(syncDocWord(updated, 'cdoc', unticked, edit)).toBe(updated);
  expect(syncDocWord(updated, 'cdoc', { ...edit, notes: 'Revised' }, unticked).word).toHaveLength(2);
});

it('uses the document type name without copying the ID number or scan', () => {
  const doc = { id: 8, no: 'A1234567', docImage: { id: 'passport-photo' }, inWords: true };
  const added = syncDocWord({}, 'psp', doc);
  expect(added.word[0].word).toBe('Passport');
  expect(added.word[0]).not.toHaveProperty('no');
  expect(added.word[0]).not.toHaveProperty('docImage');
  expect(added.word[0]).not.toHaveProperty('photo');
});


it('reuses a matching Word without replacing its notes, tags, or learning progress', () => {
  const state = { word: [{ id: 8, word: 'Warranty', meaning: 'A guarantee', notes: 'Study notes', tags: ['Study'], status: 'Learning' }] };
  const doc = { id: 12, title: ' warranty ', notes: 'Keep the receipt', tags: ['Home'], inWords: true };
  const linked = syncDocWord(state, 'cdoc', doc);
  expect(linked.word).toHaveLength(1);
  expect(linked.word[0]).toMatchObject({
    id: 8, word: 'Warranty', meaning: 'A guarantee', notes: 'Study notes\n\nKeep the receipt',
    tags: ['Study', 'Home'], status: 'Learning', docSources: ['cdoc:12'],
  });

  const updated = syncDocWord(linked, 'cdoc', { ...doc, notes: 'Receipt is in the drawer' }, doc);
  expect(updated.word[0].notes).toBe('Study notes\n\nReceipt is in the drawer');
  const second = syncDocWord(updated, 'cdoc', { ...doc, id: 13, notes: 'Store the original' });
  expect(second.word).toHaveLength(1);
  expect(second.word[0].docSources).toEqual(['cdoc:12', 'cdoc:13']);
});
