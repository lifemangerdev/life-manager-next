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
  expect(nameMatches(' Pricing talk ', ' PRICING TALK ', 'is')).toBe(true);
  expect(nameMatches('Pricing talk', 'talk', 'is')).toBe(false);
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

it('offers Is on the Word filter and matches the full word only', async () => {
  const { Crud, setFieldValue } = await import('@/components/Crud');
  rows.word = [{ id: 1, word: 'Art' }, { id: 2, word: 'Article' }, { id: 3, word: 'Fine art' }];
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  try {
    await act(async () => root.render(h(Crud, { k: 'word', empty: '' })));
    const filters = [...host.querySelectorAll('button')].find(button => button.textContent?.includes('Filter'))!;
    await act(async () => filters.click());
    const match = host.querySelector<HTMLSelectElement>('[aria-label="Word: how to match"]')!;
    const word = host.querySelector<HTMLInputElement>('[aria-label="Filter by Word"]')!;
    expect([...match.options].slice(0, 2).map(option => option.text)).toEqual(['contains', 'is']);
    await act(async () => setFieldValue(word, 'ART'));
    expect(host.textContent).toContain('Article');
    expect(host.textContent).toContain('Fine art');
    await act(async () => {
      match.value = 'is';
      match.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(host.textContent).toContain('Art');
    expect(host.textContent).not.toContain('Article');
    expect(host.textContent).not.toContain('Fine art');
  } finally {
    await act(async () => root.unmount());
    host.remove();
    delete rows.word;
  }
});
