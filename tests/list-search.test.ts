// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { video: [{ id: 1, title: 'Pricing talk', status: 'To watch', notes: 'zebra' }, { id: 2, title: 'Talk on pricing', status: 'To watch' }, { id: 3, title: 'Ads', status: 'To watch' }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('matches a name by contains, starts with and ends with, or the reverse', async () => {
  const { nameMatches } = await import('@/components/Crud');
  expect(nameMatches('Pricing talk', 'TALK')).toBe(true);
  expect(nameMatches('Pricing talk', 'talk', 'start')).toBe(false);
  expect(nameMatches('Pricing talk', ' pric', 'start')).toBe(true);
  expect(nameMatches('Pricing talk', 'talk', 'end')).toBe(true);
  expect(nameMatches('Pricing talk', 'talk', '!')).toBe(false);
  expect(nameMatches('Pricing talk', 'talk', '!start')).toBe(true);
  expect(nameMatches('Pricing talk', 'talk', '!end')).toBe(false);
});

it('search is on the list itself; the name match is in Filters', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Crud as any, { k: 'video', empty: '', editable: true })); });
  const type = async (box: HTMLInputElement, v: string) => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!; await act(async () => { set.call(box, v); box.dispatchEvent(new Event('input', { bubbles: true })); }); };
  const search = el.querySelector('.lbar input.lsearch') as HTMLInputElement;
  expect(search).toBeTruthy();
  const has = (x: string) => el.textContent!.includes(x);
  await type(search, 'zebra');
  expect(has('Pricing talk')).toBe(true);
  expect(has('Ads')).toBe(false);
  const filter = () => [...el.querySelectorAll('button')].find((b) => /Filter/.test(b.textContent || '')) as HTMLElement;
  expect(filter().textContent).not.toMatch(/\(\d/); // searching isn't counted as a filter
  await type(search, '');
  await act(async () => { filter().click(); });
  expect(el.querySelector('.ffilters input[aria-label="Search"]')).toBeNull();
  const how = el.querySelector('.fname select') as HTMLSelectElement;
  expect([...how.options].map((o) => o.text).slice(0, 3)).toEqual(['contains', 'starts with', 'ends with']);
  await type(el.querySelector('.fname input') as HTMLInputElement, 'talk');
  expect(has('Pricing talk')).toBe(true);
  expect(has('Talk on pricing')).toBe(true);
  const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!;
  await act(async () => { set.call(how, 'start'); how.dispatchEvent(new Event('change', { bubbles: true })); });
  expect(has('Talk on pricing')).toBe(true);
  expect(has('Pricing talk')).toBe(false);
  expect(filter().textContent).toContain('(1)');
});
