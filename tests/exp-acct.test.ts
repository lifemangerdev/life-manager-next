// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  bud: [{ id: 1, name: 'Flour', cat: 'Diet', cdir: 'Direct cost' }],
  debt: [{ id: 9, name: 'Car loan', bal: 1000 }],
  fcat: [{ id: 1, name: 'Diet', subs: [] }],
  exp: [],
};
const patch = vi.fn(), add = vi.fn();
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add, del() {}, patch, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('the accounting head fills itself in from the rest, until you pick one', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Expenses } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Expenses)); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /^＋/.test(b.textContent || '')) as HTMLElement).click(); });
  const form = [...el.querySelectorAll('form')].find((f) => f.querySelector('[name="acct"]')) as HTMLFormElement;
  const acct = form.querySelector('[name="acct"]') as HTMLSelectElement;
  const setIn = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  const setSel = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!;
  const desc = form.querySelector('[name="desc"]') as HTMLInputElement;
  await act(async () => { setIn.call(desc, 'Flour'); desc.dispatchEvent(new Event('input', { bubbles: true })); desc.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 10)); });
  expect(acct.value).toBe('Cost of goods sold');
  // Towards debt is a searchable pick (its value in a hidden box): picking one tells the form like the other pickers do
  const debt = form.querySelector('[name="debt"]') as HTMLInputElement;
  const pickDebt = (v: string) => { setIn.call(debt, v); debt.dispatchEvent(new Event('input', { bubbles: true })); debt.dispatchEvent(new CustomEvent('chips:changed', { bubbles: true, detail: 'debt' })); };
  await act(async () => { pickDebt('9'); await new Promise((r) => setTimeout(r, 10)); });
  expect(acct.value).toBe('Loan repayment');
  // picked by hand: it stays
  await act(async () => { setSel.call(acct, 'Asset purchase'); acct.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 10)); });
  await act(async () => { pickDebt(''); await new Promise((r) => setTimeout(r, 10)); });
  expect(acct.value).toBe('Asset purchase');
  await act(async () => { root.unmount(); });
});
