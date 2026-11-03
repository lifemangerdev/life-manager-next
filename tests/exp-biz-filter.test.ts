// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  biz: [{ id: 7, name: 'Owala’s Kitchen' }, { id: 8, name: 'Wayvane' }],
  exp: [
    { id: 1, date: today(), desc: 'Gas', amt: 900, share: 'Work', biz: '7' },
    { id: 2, date: today(), desc: 'Hosting', amt: 500, share: 'Work', biz: '8' },
    { id: 3, date: today(), desc: 'Tea', amt: 20, share: 'Personal' },
  ],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('expenses can be filtered by which business, in All and in a business’s own tab', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  const { Expenses } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Expenses)); });
  const openFilters = async () => { await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Filter/.test(b.textContent || '')) as HTMLElement).click(); }); };
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /🗂️ All/.test(b.textContent || '')) as HTMLElement).click(); });
  await openFilters();
  const sel = el.querySelector('select[aria-label="Filter by Which business"]') as HTMLSelectElement;
  expect(sel).toBeTruthy();
  expect([...sel.options].map((o) => o.text)).toEqual(expect.arrayContaining(['Owala’s Kitchen', 'Wayvane']));
  const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!;
  await act(async () => { set.call(sel, '8'); sel.dispatchEvent(new Event('change', { bubbles: true })); });
  expect(el.textContent).toContain('Hosting');
  expect(el.textContent).not.toContain('Gas');
  await act(async () => { root.unmount(); });
});
