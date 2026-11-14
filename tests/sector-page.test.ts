// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  sect: [{ id: 10, name: 'DLF Phase 3', city: 'Gurugram', state: 'Haryana', pin: '122002', borders: ['12'], tags: ['posh'] }, { id: 11, name: 'S Block', city: 'Gurugram', parent: '10' }, { id: 12, name: 'Sector 24', city: 'Gurugram' }],
  soc: [{ id: 1, name: 'Belvedere Park', sect: '10' }, { id: 2, name: 'Other Society', sect: '12' }],
  bldg: [{ id: 3, name: 'Tower B', sect: ['11'] }],
  pg: [{ id: 4, name: 'Stanza', sect: '10' }],
  school: [], hotel: [{ id: 5, name: 'Oberoi', sect: '10' }], mall: [],
};
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('a sector / locality opens as a page: its details, sub-localities, borders, and the residentials, office buildings, PGs, schools, hotels and malls in it', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-sect', 'list');
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); });
  await act(async () => { ([...el.querySelectorAll('[role="tab"]')].find((b) => /Sector/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  const line = [...el.querySelectorAll('.lines .line')].find((l) => /DLF Phase 3/.test(l.textContent || ''))! as HTMLElement;
  await act(async () => { (line.querySelector('.line-body') as HTMLElement).click(); });
  const page = el.ownerDocument.querySelector('.sect-page')!;
  expect(page).not.toBeNull();
  const t = page.textContent || '';
  expect(t).toContain('122002');
  expect(t).toContain('S Block (Gurugram)'); // sub-locality
  expect(t).toContain('Sector 24 (Gurugram)'); // borders with
  for (const h3 of ['RESIDENTIALS', 'OFFICE BUILDINGS', 'CO-LIVING SPACES / PGS', 'SCHOOLS', 'HOTELS', 'MALLS']) expect(t).toContain(h3);
  expect(t).toContain('Belvedere Park');
  expect(t).not.toContain('Other Society');
  expect(t).toContain('Tower B'); // in its sub-locality, marked
  expect(t).toContain('in S Block');
  expect(t).toContain('Stanza');
  expect(t).toContain('Oberoi');
  // an item opens in its own tab
  await act(async () => { ([...page.querySelectorAll('button')].find((b) => b.textContent === 'Oberoi') as HTMLButtonElement).click(); });
  expect(el.querySelector('[role="tab"][aria-selected="true"]')!.textContent).toMatch(/Hotels/);
});
