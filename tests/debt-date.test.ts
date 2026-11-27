// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { debt: [{ id: 1, name: 'Old loan', orig: 100, bal: 100, pay: 10, payType: 'Monthly' }, { id: 2, name: 'Car', date: '2026-03-05', orig: 100, bal: 100, pay: 10, payType: 'Monthly' }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('a new debt asks the date, starting at today; an old one stays editable without it', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  let api: any;
  await act(async () => { createRoot(el).render(h(Crud as any, { k: 'debt', empty: '', editable: true, controller: (a: any) => (api = a) })); });
  await act(async () => { api.add(); });
  const box = el.querySelector('[data-f="date"]') as HTMLElement;
  expect(box.closest('.fm')).toBeNull();
  expect((box.querySelector('input[type="date"]') as HTMLInputElement).value).toBe(today());
  await act(async () => { api.edit(rows.debt[1]); });
  expect((el.querySelector('[data-f="date"] input[type="date"]') as HTMLInputElement).value).toBe('2026-03-05');
  await act(async () => { api.edit(rows.debt[0]); });
  const old = el.querySelector('[data-f="date"] input[type="date"]') as HTMLInputElement;
  expect(old.required).toBe(false);
  expect(old.value).toBe('');
});

it('only the amount is required up front; the instalment waits under More details', async () => {
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  let api: any;
  await act(async () => { createRoot(el).render(h(Crud as any, { k: 'debt', empty: '', editable: true, controller: (a: any) => (api = a) })); });
  await act(async () => { api.add(); });
  const input = (n: string) => el.querySelector(`[name="${n}"]`) as HTMLInputElement;
  expect(input('name').required).toBe(false);
  expect(input('name').closest('.fm')).toBeNull();
  expect(input('orig').required).toBe(true);
  expect(input('orig').closest('.fm')).toBeNull();
  expect(input('pay').required).toBe(false);
  expect(input('pay').closest('.fm')).toBeTruthy();
  expect(input('payType').closest('.fm')).toBeTruthy();
});

it('a nameless debt goes by its contact, else Debt and its date', async () => {
  const { debtName } = await import('@/lib/debts');
  expect(debtName({ con: 3 }, [{ id: 3, name: 'Ravi' }])).toBe('Ravi');
  expect(debtName({ date: '2026-11-01' }, [])).toBe('Debt · 2026-11-01');
  expect(debtName({}, [])).toBe('Debt');
});

it.each([['', 'Lent'], ['Lent', 'Owed']])('saves a debt in the selected direction (%s to %s)', async (before, direction) => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  const patch = vi.spyOn(store, 'patch');
  const debt = { ...rows.debt[1], direction: before, inc: 9 };
  let edit: (row: any) => void = () => {};
  try {
    await act(async () => {
      root.render(h(Crud as any, { k: 'debt', empty: '', editable: true, controller: (api: any) => { edit = api.edit; } }));
    });
    await act(async () => { edit(debt); });
    const field = el.querySelector<HTMLSelectElement>('select[name="direction"]')!;
    expect(field.value).toBe(before || 'Owed');
    field.value = direction;
    await act(async () => { field.form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    expect(patch).toHaveBeenCalledWith('debt', debt.id, expect.objectContaining({ id: debt.id, direction, orig: debt.orig, inc: debt.inc }));
  } finally {
    await act(async () => root.unmount());
    el.remove();
    patch.mockRestore();
  }
});
