// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { sect: [{ id: 1, name: 'Sector 62', city: 'Gurugram' }] };
const added: any[] = [];
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add(k: string, r: any) { added.push([k, r]); }, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

const PASTE = `- DLF Phase 3 (Gurugram)
- Laxman Vihar (Gurugram)
- Raj bhog rasoi
- S Block, DLF Phase 3, Sector 24 (Gurugram)
- Sector 62 (Gurugram)
- Sector 4 (Gurugram)
- Sector 4 (Gurugram)`;

it('parses "Name (City)" lines, with or without a dash, keeping commas in a name', async () => {
  const { parseSectorLines } = await import('@/components/pages/lists');
  expect(parseSectorLines(PASTE)).toEqual([
    { name: 'DLF Phase 3', city: 'Gurugram' }, { name: 'Laxman Vihar', city: 'Gurugram' }, { name: 'Raj bhog rasoi', city: '' },
    { name: 'S Block, DLF Phase 3, Sector 24', city: 'Gurugram' }, { name: 'Sector 62', city: 'Gurugram' }, { name: 'Sector 4', city: 'Gurugram' }, { name: 'Sector 4', city: 'Gurugram' },
  ]);
});

it('📋 Add many adds the new ones to Sector / locality, skipping ones already there or repeated', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-places-tab', 'sect');
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); });
  let btn = [...el.querySelectorAll('button')].find((b) => b.textContent === '📋 Add many') as HTMLButtonElement;
  if (!btn) {
    // open the Sector / locality tab first
    await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Sector/.test(b.textContent || '')) as HTMLButtonElement).click(); });
    btn = [...el.querySelectorAll('button')].find((b) => b.textContent === '📋 Add many') as HTMLButtonElement;
  }
  await act(async () => { btn.click(); });
  const box = el.ownerDocument.querySelector('textarea') as HTMLTextAreaElement;
  const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
  await act(async () => { set.call(box, PASTE); box.dispatchEvent(new Event('input', { bubbles: true })); });
  expect(el.ownerDocument.body.textContent).toContain('5 new · 2 already in the list or repeated (skipped)');
  await act(async () => { ([...el.ownerDocument.querySelectorAll('button')].find((b) => b.textContent === 'Add 5') as HTMLButtonElement).click(); });
  expect(added.map(([k, r]) => [k, r.name, r.city])).toEqual([
    ['sect', 'DLF Phase 3', 'Gurugram'], ['sect', 'Laxman Vihar', 'Gurugram'], ['sect', 'Raj bhog rasoi', ''], ['sect', 'S Block, DLF Phase 3, Sector 24', 'Gurugram'], ['sect', 'Sector 4', 'Gurugram'],
  ]);
});
