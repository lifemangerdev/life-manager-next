// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { debt: [{ id: 1, name: 'Old loan', orig: 100, bal: 100, pay: 10, payType: 'Monthly' }, { id: 2, name: 'Car', date: '2026-03-05', orig: 100, bal: 100, pay: 10, payType: 'Monthly' }] };
rows.con = [{ id: 3, name: 'Ravi', cc: '+91', phone: '9876543210' }, { id: 4, name: 'Asha' }];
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
  await act(async () => el.querySelector<HTMLInputElement>('input[aria-label="Contact"]')!.focus());
  expect([...el.querySelectorAll('[data-f="con"] [role="option"] > span')].map((o) => o.textContent))
    .toEqual(['No contact', 'Ravi (+91 9876543210)', 'Asha']);
  expect(input('orig').required).toBe(true);
  expect(input('orig').closest('.fm')).toBeNull();
  expect(input('pay').required).toBe(false);
  expect(input('pay').closest('.fm')).toBeTruthy();
  expect(input('payType').closest('.fm')).toBeTruthy();
});

it.each(['add', 'edit'] as const)('creates and selects a contact from the %s debt form', async (mode) => {
  const { Crud, setFieldValue } = await import('@/components/Crud');
  const el = document.body.appendChild(document.createElement('div'));
  const root = createRoot(el);
  const originalContacts = rows.con;
  const add = vi.spyOn(store, 'add').mockImplementation((key, row) => {
    if (key === 'con') rows.con = [...rows.con, row];
  });
  let api: any;
  try {
    await act(async () => root.render(h(Crud as any, { k: 'debt', empty: '', editable: true, controller: (value: any) => { api = value; } })));
    await act(async () => mode === 'add' ? api.add() : api.edit(rows.debt[0]));
    const input = el.querySelector<HTMLInputElement>('input[aria-label="Contact"]')!;
    await act(async () => { input.focus(); setFieldValue(input, 'Neha'); });
    const create = el.querySelector('.sug-create')!;
    expect(create.textContent).toContain('Create “Neha” as a new contact');
    await act(async () => create.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })));
    expect(add).toHaveBeenCalledWith('con', expect.objectContaining({ name: 'Neha' }));
    expect(el.querySelector<HTMLInputElement>('input[name="con"]')?.value).toBe(String(rows.con.at(-1).id));
    expect(input.value).toBe('Neha');
  } finally {
    await act(async () => root.unmount());
    el.remove();
    rows.con = originalContacts;
    add.mockRestore();
  }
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
