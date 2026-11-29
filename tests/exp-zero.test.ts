// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const add = vi.fn();
const store: any = { S: { prof: {}, me: {} }, list: () => [], add, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('an expense of 0 (or nothing) isn’t saved', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  let api: any;
  const root = createRoot(el);
  await act(async () => { root.render(h(Crud as any, { k: 'exp', empty: '', editable: true, controller: (a: any) => (api = a) })); });
  await act(async () => { api.add({ desc: 'Tea', pay: 'Cash', cat: 'Food' }); });
  const form = [...el.querySelectorAll('form')].find((f) => f.querySelector('[name="amt"]')) as HTMLFormElement;
  const amt = form.querySelector('[name="amt"]') as HTMLInputElement;
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  for (const v of ['0', '', '-5']) {
    await act(async () => { set.call(amt, v); amt.dispatchEvent(new Event('input', { bubbles: true })); });
    await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    expect(add, v).not.toHaveBeenCalled();
    expect(el.textContent, v).toContain('Total amount must be more than 0.');
  }
  await act(async () => { root.unmount(); });
});

it('an expense needs its bank account, unless paid in cash or by someone else', async () => {
  const { C } = await import('@/lib/config');
  const bank = C.exp.f.find((f) => f.n === 'bank')!;
  const fd = (o: Record<string, string>) => { const x = new FormData(); Object.entries(o).forEach(([k, v]) => x.set(k, v)); return x; };
  expect(bank.needWhen!(fd({ pay: 'UPI' }))).toBe(true);
  expect(bank.needWhen!(fd({ pay: 'Cash' }))).toBe(false);
  expect(bank.needWhen!(fd({ pay: 'UPI', payer: 'Someone else paid' }))).toBe(false);
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  let api: any;
  const root = createRoot(el);
  await act(async () => { root.render(h(Crud as any, { k: 'exp', empty: '', editable: true, controller: (a: any) => (api = a) })); });
  await act(async () => { api.add({ desc: 'Tea', pay: 'UPI', cat: 'Food', amt: '20' }); });
  const form = [...el.querySelectorAll('form')].find((f) => f.querySelector('[name="amt"]')) as HTMLFormElement;
  await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  expect(el.textContent).toContain('Bank account is needed.');
  await act(async () => { root.unmount(); });
});

it('the bank account comes straight after the payment method; tags stay visible in Main', async () => {
  const { C, ASK_FIRST } = await import('@/lib/config');
  const n = C.exp.f.map((f) => f.n);
  expect(n.indexOf('bank')).toBe(n.indexOf('pay') + 1);
  const tags = C.exp.f.find((f) => f.n === 'tags')!;
  expect(tags.opt && !tags.showWhen && !tags.hideWhen && (ASK_FIRST.exp || []).includes('tags')).toBe(true);
});

it('links the account holder when an expense uses Other and clears the link when edited to Cash', async () => {
  const { Crud } = await import('@/components/Crud');
  const { OTHER_EXPENSE_BANK } = await import('@/lib/bankflow');
  const contact = { id: 'holder', name: 'Ravi' };
  const patch = vi.fn();
  const originalList = store.list;
  const originalPatch = store.patch;
  store.list = (key: string) => key === 'con' ? [contact] : [];
  store.patch = patch;
  add.mockClear();
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  let api: any;
  try {
    await act(async () => { root.render(h(Crud as any, { k: 'exp', empty: '', editable: true, controller: (a: any) => (api = a) })); });
    await act(async () => { api.add({ desc: 'Tea', pay: 'UPI', cat: 'Food', amt: '20', nw: 'Want' }); });
    const holder = () => el.querySelector<HTMLElement>('[data-f="bankContact"]')!;
    const change = async (name: string, value: string) => {
      const select = el.querySelector<HTMLSelectElement>(`select[name="${name}"]`)!;
      await act(async () => {
        select.value = value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
      });
    };
    const submit = () => act(async () => {
      holder().closest('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(holder().hidden).toBe(true);
    await change('bank', OTHER_EXPENSE_BANK);
    expect(holder().hidden).toBe(false);
    await submit();
    expect(el.textContent).toContain('Whose bank account? is needed.');
    await act(async () => { holder().querySelector<HTMLInputElement>('[role="combobox"]')!.focus(); });
    const option = Array.from(holder().querySelectorAll('[role="option"]')).find((node) => node.textContent === contact.name)!;
    await act(async () => { option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })); });
    await submit();
    expect(add).toHaveBeenCalledWith('exp', expect.objectContaining({ bank: OTHER_EXPENSE_BANK, bankContact: contact.id }));
    const saved = add.mock.calls[0][1];
    await act(async () => { api.edit(saved); });
    expect(holder().querySelector<HTMLInputElement>('[role="combobox"]')!.value).toBe(contact.name);
    await change('pay', 'Cash');
    expect(holder().hidden).toBe(true);
    await submit();
    expect(patch).toHaveBeenCalledWith('exp', saved.id, expect.objectContaining({ bank: '', bankContact: '' }));
  } finally {
    await act(async () => { root.unmount(); });
    el.remove();
    store.list = originalList;
    store.patch = originalPatch;
  }
});
