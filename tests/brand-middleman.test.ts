// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  ven: [{ id: 1, name: 'Blinkit' }, { id: 2, name: 'Colgate' }],
  exp: [{ id: 1, date: today(), desc: 'Toothpaste', amt: 120, brand: 'Colgate', merch: 'Blinkit', share: 'Personal' }, { id: 2, date: today(), desc: 'Dinner', amt: 400, merch: 'Zomato', share: 'Personal' }],
  bud: [{ id: 1, name: 'Toothpaste', brands: ['Colgate'], merch: ['Blinkit'], lim: 120 }],
};
const add = vi.fn();
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
// (All mode shows these charts once, by side: they're checked on the Personal side)
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'life' }));

it('expenses and budgets ask the brand and who it was bought through, up front', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  for (const [k, brand, via] of [['exp', 'brand', 'merch'], ['bud', 'brands', 'merch']]) {
    const el = document.createElement('div'); document.body.append(el);
    let api: any;
    const root = createRoot(el);
    await act(async () => { root.render(h(Crud as any, { k, empty: '', editable: true, controller: (a: any) => (api = a) })); });
    await act(async () => { api.add(); });
    const b = el.querySelector(`[data-f="${brand}"]`) as HTMLElement, m = el.querySelector(`[data-f="${via}"]`) as HTMLElement;
    expect(b.textContent, k).toContain('Brand');
    expect(m.textContent, k).toMatch(/Paid to|Where you buy it/);
    expect(b.closest('.fm'), k).toBeNull();
    expect(m.closest('.fm'), k).toBeNull();
    await act(async () => { root.unmount(); });
  }
});

it('the analytics split by middleman and by brand', async () => {
  const { ExpenseAnalytics } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(ExpenseAnalytics, { biz: '*' })); });
  const card = (t: RegExp) => [...el.querySelectorAll('.card')].find((c) => t.test(c.textContent || ''))!.textContent!;
  expect(card(/Top paid to/)).toContain('Zomato');
  expect(card(/Top brands/)).toContain('Colgate');
  expect(card(/Top brands/)).toContain('No brand');
  await act(async () => { root.unmount(); });
});

it('a vendor that is the brand also gets the expenses of that brand', async () => {
  const { Vendors } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Vendors)); });
  await act(async () => { ([...el.querySelectorAll('.vtog button')].find((b) => /Table/.test(b.textContent || '')) as HTMLElement).click(); });
  const row = (n: string) => [...el.querySelectorAll('tr')].find((r) => r.textContent!.includes(n))!.textContent!;
  expect(row('Colgate')).toMatch(/1 expense/);
  expect(row('Blinkit')).toMatch(/1 expense/);
  await act(async () => { root.unmount(); });
});

it('a brand not in the list yet can be created from the box', async () => {
  const { Crud } = await import('@/components/Crud');
  for (const [k, n] of [['exp', 'brand'], ['bud', 'brands']]) {
    const el = document.createElement('div'); document.body.append(el);
    let api: any;
    const root = createRoot(el);
    await act(async () => { root.render(h(Crud as any, { k, empty: '', editable: true, controller: (a: any) => (api = a) })); });
    await act(async () => { api.add(); });
    const box = el.querySelector(`[data-f="${n}"] input:not([type="hidden"])`) as HTMLInputElement;
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    await act(async () => { box.focus(); set.call(box, 'Patanjali'); box.dispatchEvent(new Event('input', { bubbles: true })); });
    expect(el.querySelector(`[data-f="${n}"]`)!.textContent, k).toMatch(/Patanjali/);
    expect(el.querySelector(`[data-f="${n}"]`)!.textContent, k).toMatch(/＋|Add|Create/);
    await act(async () => { root.unmount(); });
  }
});

it('Paid the brand directly hides Paid to, and counts as the brand', async () => {
  const { Crud } = await import('@/components/Crud');
  for (const k of ['exp', 'bud']) {
    const el = document.createElement('div'); document.body.append(el);
    let api: any;
    const root = createRoot(el);
    await act(async () => { root.render(h(Crud as any, { k, empty: '', editable: true, controller: (a: any) => (api = a) })); });
    await act(async () => { api.add(); });
    const tick = el.querySelector('[name="direct"]') as HTMLInputElement;
    expect(tick, k).toBeTruthy();
    expect((el.querySelector('[data-f="merch"]') as HTMLElement).hidden, k).toBe(false);
    await act(async () => { tick.click(); });
    expect((el.querySelector('[data-f="merch"]') as HTMLElement).hidden, k).toBe(true);
    await act(async () => { root.unmount(); });
  }
  rows.exp.push({ id: 3, date: today(), desc: 'Shoes', amt: 3000, brand: 'Bata', direct: true, share: 'Personal' });
  const { ExpenseAnalytics } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(ExpenseAnalytics, { biz: '*' })); });
  expect([...el.querySelectorAll('.card')].find((c) => /Top paid to/.test(c.textContent || ''))!.textContent).toContain('The brand (direct)');
  await act(async () => { root.unmount(); });
  rows.exp.pop();
});
