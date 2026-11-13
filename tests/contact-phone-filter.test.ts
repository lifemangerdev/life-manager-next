// @vitest-environment jsdom
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { C } from '@/lib/config';
import { FilterBar, applyFilters, NOT } from '@/components/Crud';
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ list: () => [], S: { prof: {}, me: {} } }) }));
const rows = [
  { id: 1, cc: '+91', phone: '98765 43210', cc2: '+44', phone2: '20-7946-0000' },
  { id: 2, cc: '+91', phone: '9123456780' },
  { id: 3, cc: '+91', phone: '' },
];
const ids = (flt: Record<string, string>) => applyFilters(C.con.f, rows, flt, () => [], false).map((r: any) => r.id);
it('searches parts of primary and secondary phone numbers without formatting', () => {
  expect(ids({ phone: '765 432' })).toEqual([1]);
  expect(ids({ phone: '+91 987' })).toEqual([1]);
  expect(ids({ phone2: '(7946)' })).toEqual([1]);
  expect(ids({ phone: '765', [NOT + 'phone']: '1' })).toEqual([2, 3]);
  expect(ids({ phone: 'letters' })).toEqual([]);
  expect(ids({ phone: '' })).toEqual([1, 2, 3]);
});
it('shows search inputs instead of number dropdowns', () => {
  const html = renderToStaticMarkup(h(FilterBar, { fields: C.con.f, rows, flt: {}, setFlt() {}, shown: 3, done: false }));
  const el = document.createElement('div'); el.innerHTML = html;
  for (const name of ['Phone', 'Secondary phone']) {
    expect(el.querySelector(`input[type="search"][aria-label="Filter by ${name}"]`)).toBeTruthy();
    expect(el.querySelector(`select[aria-label="Filter by ${name}"]`)).toBeNull();
  }
});
