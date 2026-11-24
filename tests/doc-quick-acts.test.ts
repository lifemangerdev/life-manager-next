// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  cdoc: [{ id: 2, title: 'GST Certificate', dtype: 'GST Certificate', share: 'Work', docPdf: { id: 'a1', name: 'gst.pdf', type: 'application/pdf' } }, { id: 3, title: 'No file yet', dtype: 'GST Certificate', share: 'Work' }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('📄 Docs: a document with a file has 👁️ Preview, ⬇️ Download and 📤 Share among its (hover) actions', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-cdoc', 'table');
  const { DocsSide } = await import('@/components/pages/docs');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(DocsSide, { side: 'work' })); });
  await act(async () => { (el.querySelector('[aria-label="Open GST Certificate"]') as HTMLButtonElement).click(); });
  for (const a of ['Preview', 'Download', 'Share']) expect(document.querySelectorAll(`[aria-label="${a} GST Certificate"]`).length, a).toBeGreaterThan(0);
  // 🪪 cards, not a table (no view switch)
  expect(document.querySelector('.fullv table')).toBeNull();
  expect(document.querySelectorAll('.doc-cardx').length).toBe(2);
  expect(document.querySelector('.fullv .vtog')).toBeNull();
  // one without a file has none
  expect(document.querySelectorAll('[aria-label="Share No file yet"]').length).toBe(0);
});

describe('doc card buttons show on hover', () => {
  it('hides .doc-acts until the card is hovered or focused (pointer devices only)', async () => {
    const css = (await import('node:fs')).readFileSync('app/globals.css', 'utf8');
    expect(css).toMatch(/@media\(hover:hover\)\{\.doc-acts\{opacity:0[^}]*\}\.doc-cardx:hover \.doc-acts,\.doc-cardx:focus-within \.doc-acts\{opacity:1\}\}/);
  });
});
