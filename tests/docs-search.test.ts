// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { DocsSide } from '@/components/pages/docs';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  pan: [{ id: 1, no: 'ABCDE1234F' }],
  cdoc: [{ id: 2, title: 'Car insurance', share: 'Personal', docPdf: { name: 'renewal-2027.pdf' } }, { id: 3, title: 'Office lease', share: 'Work' }],
};
vi.mock('@/lib/store', () => ({ useStore: () => ({ list: (k: string) => rows[k] || [], patch() {}, add() {}, del() {} }) }));
vi.mock('@/lib/scope', () => ({ useScope: () => 'all' }));
vi.mock('@/components/pages/photos', () => ({ PassportPhotos: () => null }));
vi.mock('@/components/Crud', () => ({ Crud: ({ k, filter }: any) => h('div', {}, (rows[k] || []).filter(filter).map((r: any) => h('span', { key: r.id }, r.title || r.no))) }));

it('searches document types and attachment filenames, clears results, and respects the personal tab', async () => {
  const el = document.createElement('div');
  const root = createRoot(el);
  await act(async () => root.render(h(DocsSide, { side: 'life' })));
  const search = el.querySelector('input[type=search]') as HTMLInputElement;
  const type = async (value: string) => act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(search, value);
    search.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await type(' PAN card ');
  expect([...el.querySelectorAll('h3')].map((x) => x.textContent)).toEqual(['💳 PAN Card']);
  expect(el.textContent).toContain('ABCDE1234F');
  await type('renewal-2027');
  expect(el.textContent).toContain('Car insurance');
  expect(el.textContent).not.toContain('Office lease');
  await type('office');
  expect(el.querySelector('[role=status]')?.textContent).toContain('No documents match');
  await act(async () => ([...el.querySelectorAll('button')].find((b) => b.textContent === 'Clear search') as HTMLButtonElement).click());
  // cleared: every document type is back as a card
  expect(el.querySelectorAll('.doc-card').length).toBe(11);
  expect(search.value).toBe('');
  await act(async () => root.unmount());
});
