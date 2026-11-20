// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  dish: [{ id: 3, name: 'Paneer tikka' }],
  fcat: [{ id: 1, name: 'Diet', subs: ['Dine out'] }, { id: 2, name: 'Travel', subs: [] }],
  exp: [],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🍲 an expense named after a dish gets the Diet category', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Expenses } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Expenses)); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /^＋/.test(b.textContent || '')) as HTMLElement).click(); });
  const form = [...el.querySelectorAll('form')].find((f) => f.querySelector('[name="desc"]')) as HTMLFormElement;
  const desc = form.querySelector('[name="desc"]') as HTMLInputElement;
  const setIn = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  await act(async () => { setIn.call(desc, 'Paneer tikka'); desc.dispatchEvent(new Event('input', { bubbles: true })); desc.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 10)); });
  const cat = form.querySelector('[name="cat"]') as HTMLInputElement | HTMLSelectElement;
  expect(cat.value).toMatch(/^Diet/);
  await act(async () => { root.unmount(); });
});

it('⚖️ Need or want? must be picked for a personal expense (not for a Work one, where it’s hidden)', async () => {
  const { Expenses } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Expenses)); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /^＋/.test(b.textContent || '')) as HTMLElement).click(); });
  const form = [...el.querySelectorAll('form')].find((f) => f.querySelector('[name="nw"]')) as HTMLFormElement;
  const nw = form.querySelector('[name="nw"]') as HTMLSelectElement;
  expect(nw.required).toBe(true);
  const share = form.querySelector('[name="share"]') as HTMLSelectElement;
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(share, 'Work'); share.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 10)); });
  expect(nw.required).toBe(false);
  await act(async () => { root.unmount(); });
});
