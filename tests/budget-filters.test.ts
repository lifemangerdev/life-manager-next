// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const buds = [
  { id: 1, name: 'Rent', rec: 'Monthly', ctype: 'Fixed cost', cat: 'Home', lim: 20000, nw: 'Need' },
  { id: 2, name: 'Groceries', rec: 'Weekly', ctype: 'Variable cost', cat: 'Food', lim: 3000, nw: 'Need' },
  { id: 3, name: 'Movies', rec: 'Monthly', ctype: 'Variable cost', cat: 'Fun', lim: 1000, nw: 'Want' },
];
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => (k === 'bud' ? buds : []), add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('budget analytics filters by frequency, fixed or variable, category and more', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Budget } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Budget)); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Analytics/.test(b.textContent || '')) as HTMLElement).click(); });
  const box = el.querySelector('.bud-flt') as HTMLElement;
  const labels = [...box.querySelectorAll('label')].map((l) => l.firstChild!.textContent);
  for (const l of ['🔁 Buying frequency', '📐 Fixed / variable', '🏷️ Category', '⚖️ Need / want']) expect(labels).toContain(l);
  expect(box.textContent).toContain('3 of 3 budgets');
  const pick = async (label: string, v: string) => {
    const sel = [...box.querySelectorAll('label')].find((l) => l.firstChild!.textContent === label)!.querySelector('select') as HTMLSelectElement;
    const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!;
    await act(async () => { set.call(sel, v); sel.dispatchEvent(new Event('change', { bubbles: true })); });
  };
  await pick('📐 Fixed / variable', 'Variable cost');
  expect(el.querySelector('.bud-flt')!.textContent).toContain('2 of 3 budgets · ₹4,000');
  await pick('🔁 Buying frequency', 'Monthly');
  expect(el.querySelector('.bud-flt')!.textContent).toContain('1 of 3 budgets · ₹1,000');
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Clear filters/.test(b.textContent || '')) as HTMLElement).click(); });
  expect(el.querySelector('.bud-flt')!.textContent).toContain('3 of 3 budgets');
  await act(async () => { root.unmount(); });
});
