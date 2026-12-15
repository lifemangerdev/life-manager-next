// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const buds = [
  { id: 1, name: 'Rent', rec: 'Monthly', ctype: 'Fixed cost', cat: 'Home', lim: 20000, nw: 'Need', budgetType: 'Expense' },
  { id: 2, name: 'Groceries', rec: 'Weekly', ctype: 'Variable cost', cat: 'Food', lim: 3000, nw: 'Need', budgetType: 'Expense' },
  { id: 3, name: 'Movies', rec: 'Monthly', ctype: 'Variable cost', cat: 'Fun', lim: 1000, nw: 'Want', budgetType: 'Investment' },
];
const add = vi.fn();
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => (k === 'bud' ? buds : []), add, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('duplicates a budget item as an independent copy', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Budget } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Budget)); });
  const click = async (re: RegExp) => {
    await act(async () => { ([...el.querySelectorAll('button')].find((b) => re.test(b.textContent || '') || re.test(b.getAttribute('title') || '')) as HTMLElement).click(); });
  };
  await click(/^⧉$/);
  await click(/^⧉ Duplicate$/);
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
  const copy = add.mock.calls.find(([k]) => k === 'bud')?.[1];
  expect(copy.name).toMatch(/ \(copy\)$/);
  expect(copy).toMatchObject({ twin: '', hab: '', isHab: false, log: {} });
  expect(copy.id).not.toBe(1);
});

it('shows work budgets in the work scope while keeping personal budgets separate', async () => {
  const { budgetInTab } = await import('@/components/pages/finance');
  const work = { id: 4, name: 'Jute bag', share: 'Work', biz: ['b1'], important: true, urgent: true, stock: false };
  const personal = { id: 5, name: 'Tea', share: 'Personal' };
  const both = { id: 6, name: 'Phone', share: 'Both' };

  expect(budgetInTab(work, undefined, 'work')).toBe(true);
  expect(budgetInTab(personal, undefined, 'work')).toBe(false);
  expect(budgetInTab(both, undefined, 'work')).toBe(true);
  expect(budgetInTab(personal, undefined, 'life')).toBe(true);
  expect(budgetInTab(work, undefined, 'life')).toBe(false);
});

it('restores the Budget search after reloading the list', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Budget } = await import('@/components/pages/finance');
  const el = document.createElement('div');
  document.body.append(el);
  let root = createRoot(el);
  await act(async () => { root.render(h(Budget)); });
  const search = el.querySelector<HTMLInputElement>('input[aria-label="Search"]')!;
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  const searchFor = async (input: HTMLInputElement, value: string) => act(async () => {
    setValue.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await searchFor(search, 'Groceries');
  await act(async () => { root.unmount(); });
  root = createRoot(el);
  await act(async () => { root.render(h(Budget)); });
  const restored = el.querySelector<HTMLInputElement>('input[aria-label="Search"]')!;
  expect(restored.value).toBe('Groceries');
  await searchFor(restored, '');
  await act(async () => { root.unmount(); });
  el.remove();
});

it('budget analytics filters by frequency, fixed or variable, category and more', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Budget } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  let root = createRoot(el);
  const openAnalytics = async () => {
    await act(async () => {
      ([...el.querySelectorAll('button')].find((b) => /Analytics/.test(b.textContent || '')) as HTMLElement | undefined)?.click();
    });
  };
  await act(async () => { root.render(h(Budget)); });
  await openAnalytics();
  const budgetTypeChart = [...el.querySelectorAll('.analytics-card')].find((card) => card.textContent?.includes('By budget type'));
  expect(budgetTypeChart?.querySelector('[aria-label^="Expense:"]')).toBeTruthy();
  expect(budgetTypeChart?.querySelector('[aria-label^="Investment:"]')).toBeTruthy();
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
  await act(async () => { root.unmount(); });
  root = createRoot(el);
  await act(async () => { root.render(h(Budget)); });
  if (!el.querySelector('.bud-flt')) await openAnalytics();
  expect(el.querySelector('.bud-flt')!.textContent).toContain('1 of 3 budgets · ₹1,000');
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Clear filters/.test(b.textContent || '')) as HTMLElement).click(); });
  expect(el.querySelector('.bud-flt')!.textContent).toContain('3 of 3 budgets');
  await act(async () => { root.unmount(); });
});
