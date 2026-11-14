// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { sect: [{ id: 2, name: 'Sector 24', city: 'Gurugram' }, { id: 1, name: 'DLF Phase 3', city: 'Gurugram' }, { id: 3, name: 'S Block', city: 'Gurugram', parent: '1' }] };
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('📋 in the name heading copies every listed name, top to bottom; the sector form has no Sub-localitys box', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  let copied = '';
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t: string) => { copied = t; } } });
  localStorage.setItem('lifemgr-view-sect', 'table');
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); });
  await act(async () => { ([...el.querySelectorAll('[role="tab"]')].find((b) => /Sector/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  // the heading counts what's listed
  expect(el.querySelector('thead th.tname')!.textContent).toContain('Sector / locality (3)');
  const btn = el.querySelector('thead th.tname .th-copy button') as HTMLButtonElement;
  expect(btn.getAttribute('aria-label')).toBe('Copy all 3 names, top to bottom');
  await act(async () => { btn.click(); await new Promise((r) => setTimeout(r, 10)); });
  const order = [...el.querySelectorAll('tbody td.tname')].map((td) => (td.textContent || '').match(/DLF Phase 3|S Block|Sector 24/)![0]);
  expect(copied.split('\n')).toEqual(order);
  // the add form has no ↳ Sub-localitys box
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Add sector \/ locality/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(el.ownerDocument.body.textContent).not.toMatch(/Sub-localitys/);
  expect(el.ownerDocument.body.textContent).toContain('Sub-locality of');
});
