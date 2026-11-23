// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  bud: [{ id: 5, name: 'Study table', merch: ['IKEA'], cmp: [
    { id: 1, ven: 'IKEA', brand: 'Linnmon', material: 'Particle board', qty: 1, unit: 'piece', price: 7000 },
    { id: 2, ven: 'Local carpenter', material: 'Teak wood', qty: 2, unit: 'piece', price: 12000 },
  ] }],
  ven: [{ id: 1, name: 'Pepperfry' }],
};
const patch = vi.fn((k: string, id: any, ch: any) => { Object.assign(data[k].find((x) => x.id === id), ch); });
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('⚖️ a budget item’s vendor comparison: per-unit price, 🏆 the lowest, ✅ Choose sets the price and where you buy it', async () => {
  const { VendorCompare, perUnit } = await import('@/components/VendorCompare');
  expect(perUnit({ id: 0, price: '12,000', qty: 2 })).toBe(6000);
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  const draw = async () => { await act(async () => { root.render(h(VendorCompare, { b: data.bud[0], key: Math.random() })); }); };
  await draw();
  const heads = [...el.querySelectorAll('th')].map((t) => t.textContent);
  expect(heads).toEqual(expect.arrayContaining(['Vendor', 'Brand / model', 'Material', 'Qty', 'Unit', 'Price (₹)', 'Per unit']));
  const rows = [...el.querySelectorAll('tbody tr')];
  expect(rows[1].className).toContain('vcmp-best');
  expect(rows[1].textContent).toContain('🏆 Best price');
  expect(el.querySelector('datalist')!.innerHTML).toContain('Pepperfry');
  await act(async () => { (rows[1].querySelector('button') as HTMLButtonElement).click(); });
  expect(data.bud[0]).toMatchObject({ cmpPick: 2, cur: 6000, merch: ['IKEA', 'Local carpenter'] });
  // ＋ Add vendor, then type into its cells
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Add vendor/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  await draw();
  expect(data.bud[0].cmp).toHaveLength(3);
  const price = [...el.querySelectorAll('tbody tr')][2].querySelector('input[aria-label^="Price"]') as HTMLInputElement;
  price.value = '5000';
  await act(async () => { price.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); });
  expect(data.bud[0].cmp[2].price).toBe('5000');
});
