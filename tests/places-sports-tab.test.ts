// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  plc: [{ id: 1, title: 'Tau Devi Lal Stadium', ptype: 'Sports area', status: 'Visited' }, { id: 2, title: 'Goa', ptype: 'Beach', status: 'Visited' }, { id: 3, title: 'Turf 24', ptype: 'Sports area', status: 'Want to visit' }],
};
const added: any[] = [];
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add: (k: string, r: any) => { added.push([k, r]); (data[k] ||= []).push(r); }, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🏟️ Places › Sports: the places that are a Sports area; one added there is a Sports area', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 403, json: async () => ({}) })));
  localStorage.clear();
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); await new Promise((r) => setTimeout(r, 30)); });
  const tab = [...el.querySelectorAll('[role=tab]')].find((b) => b.textContent?.startsWith('🏟️ Sports')) as HTMLButtonElement;
  expect(tab.textContent).toBe('🏟️ Sports (2)');
  await act(async () => { tab.click(); await new Promise((r) => setTimeout(r, 30)); });
  expect(el.textContent).toContain('Tau Devi Lal Stadium');
  expect(el.textContent).toContain('Turf 24');
  expect(el.textContent).not.toContain('Goa');
  // ＋ Add: the form starts as a Sports area
  const addBtn = [...el.querySelectorAll('button')].find((b) => /^＋ ?Add/.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { addBtn.click(); });
  const type = document.querySelector('[name=ptype]') as HTMLInputElement;
  expect(type.value).toBe('Sports area');
});

it('🏟️ a sports area is not asked its economic class', async () => {
  const { C } = await import('@/lib/config');
  expect(C.plc.f.find((f) => f.n === 'eclass')!.hideWhen).toEqual(['ptype', ['Sports area']]);
  const add = [...document.querySelectorAll('[data-f="eclass"]')] as HTMLElement[];
  expect(add.length).toBeGreaterThan(0);
  expect(add.every((x) => x.hidden)).toBe(true); // the form opened from the Sports tab above
});
