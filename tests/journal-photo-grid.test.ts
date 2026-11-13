import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { JournalPhotos } from '@/components/pages/planner';

const pic = (n: number) => ({ id: `p${n}`, type: 'link', url: `https://example.com/${n}.jpg` });

it('📸 a journal entry with more than 2 photos shows them two to a row on a computer', () => {
  const three = renderToStaticMarkup(h(JournalPhotos, { r: { date: '2026-11-13', photo: pic(1), pics: [pic(2), pic(3)] } }));
  expect(three).toContain('journal-photos jp-grid');
  expect(three.match(/<img/g)).toHaveLength(3);
  const two = renderToStaticMarkup(h(JournalPhotos, { r: { date: '2026-11-13', photo: pic(1), pics: [pic(2)] } }));
  expect(two).not.toContain('jp-grid');
  expect(renderToStaticMarkup(h(JournalPhotos, { r: { date: '2026-11-13' } }))).toBe('');
  // two columns only above the phone width
  expect(readFileSync('app/material.css', 'utf8')).toMatch(/@media\(min-width:721px\)\{\.journal-photos\.jp-grid\{display:grid;grid-template-columns:repeat\(2/);
});
