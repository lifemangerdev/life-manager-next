// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { setScope } from '@/lib/scope';
import { money, moneyFine } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { bud: [{ id: 1, name: 'Headphones', share: 'Both', cat: 'Tech', ideal: 30000, idealName: 'Sony XM5', min: 1500, minName: 'Boat 450 https://shop.example.com/boat', cur: 8000, qty: 2, lim: 60000 }] };
const store: any = { S: { prof: {}, me: {}, budSplit: { workingHours: { all: 8, work: 4 }, workingDays: { work: 5 } } }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('asks an optional name beside each price, and shows those given', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  let api: any;
  const root = createRoot(el);
  await act(async () => { root.render(h(Crud as any, { k: 'bud', empty: '', editable: true, controller: (a: any) => (api = a) })); });
  await act(async () => { api.add(); });
  for (const n of ['idealName', 'minName', 'curName']) {
    const box = el.querySelector(`[name="${n}"]`) as HTMLInputElement;
    expect(box, n).toBeTruthy();
    expect(box.required).toBe(false);
    expect(box.closest('.fm')).toBeNull();
  }
  const season = el.querySelector<HTMLInputElement>('input[aria-label="Search Season"]')!;
  await act(async () => { season.focus(); });
  for (const value of ['Summer', 'Monsoon']) {
    const option = el.querySelector(`[role="option"][data-season="${value}"]`)!;
    await act(async () => { option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); });
  }
  expect(new FormData(season.form!).getAll('season')).toEqual(['Summer', 'Monsoon']);
  await act(async () => { root.unmount(); });
  const { Budget } = await import('@/components/pages/finance');
  const el2 = document.createElement('div'); document.body.append(el2);
  const r2 = createRoot(el2);
  await act(async () => { r2.render(h(Budget)); });
  const text = el2.textContent!;
  expect(text).toContain('Sony XM5');
  expect(text).toContain('Boat 450');
  const a = el2.querySelector('a[href="https://shop.example.com/boat"]');
  expect(a).toBeTruthy();
  const table = [...el2.querySelectorAll<HTMLButtonElement>('.vtog button')].find((button) => button.textContent?.includes('Table'));
  expect(table).toBeTruthy();
  await act(async () => { table!.click(); });
  const headers = [...el2.querySelectorAll('thead th')].map((header) => header.textContent || '');
  expect(headers.some((header) => header.startsWith('Total amount'))).toBe(false);
  const rangeIndex = headers.findIndex((header) => header.startsWith('Price range'));
  expect(rangeIndex).toBeGreaterThanOrEqual(0);
  expect(headers.slice(rangeIndex + 1, rangeIndex + 5)).toEqual([
    expect.stringContaining('Minimum price (need basis, cheapest)'),
    expect.stringContaining('Current price'),
    expect.stringContaining('Ideal price'),
    'Cost per use',
  ]);
  expect(headers.slice(rangeIndex + 5, rangeIndex + 10)).toEqual(['Per week', 'Per day', 'Per hour', 'Per minute', 'Per second']);
  expect(headers).not.toContain('Cost breakdown (current price)');
  const costFor = (period: string) => el2.querySelector(`tbody tr:first-child [title="Per ${period} at current price"]`)?.textContent;
  const dailyCost = 16000 / (365 / 12);
  expect(costFor('day')).toContain(money(Math.round(dailyCost)));
  expect(costFor('hour')).toContain(moneyFine(dailyCost / 8));
  expect(headers).toEqual(expect.arrayContaining(['In bag', 'Part of which bag']));
  await act(async () => { setScope('work'); });
  const workHeaders = [...el2.querySelectorAll('thead th')].map((header) => header.textContent || '');
  expect(workHeaders).toContain('In stock?');
  expect(workHeaders).not.toContain('In bag');
  expect(workHeaders).not.toContain('Part of which bag');
  const workdayCost = dailyCost * 7 / 5;
  expect(costFor('day')).toContain(money(Math.round(workdayCost)));
  expect(costFor('hour')).toContain(money(Math.round(workdayCost / 4)));
  await act(async () => { r2.unmount(); });
  setScope('all');
});

it('keeps the Budget product category picker open to add multiple categories to a legacy item', async () => {
  const { Crud, setFieldValue } = await import('@/components/Crud');
  const item = { ...rows.bud[0], rec: 'Monthly', share: 'Personal', pcatg: 'Accessories' };
  rows.prodcat = [{ name: 'Accessories' }, { name: 'Electronics' }, { name: 'Gifts' }];
  const patch = vi.spyOn(store, 'patch');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  let api: any;
  const add = vi.spyOn(store, 'add');
  add.mockClear();
  try {
    await act(async () => root.render(h(Crud, { k: 'bud', empty: '', editable: true, controller: (value) => { api = value; } })));
    await act(async () => api.edit(item));
    const picker = host.querySelector('[data-chips="pcatg"]')!;
    const search = picker.querySelector<HTMLInputElement>('[role="combobox"]')!;
    const categories = () => new FormData(search.form!).getAll('pcatg');
    expect(categories()).toEqual(['Accessories']);
    await act(async () => search.focus());
    const electronics = [...picker.querySelectorAll('[role="option"]')].find((option) => option.textContent === 'Electronics')!;
    await act(async () => electronics.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })));
    expect(search.getAttribute('aria-expanded')).toBe('true');
    expect(picker.querySelector('[role="option"]')?.textContent).toBe('Gifts');
    await act(async () => search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })));
    expect(categories()).toEqual(['Accessories', 'Electronics', 'Gifts']);
    await act(async () => { setFieldValue(search, 'Accessories'); });
    expect([...picker.querySelectorAll('[role="option"]')].some((option) => option.textContent?.includes('as a product category'))).toBe(false);
    await act(async () => { setFieldValue(search, 'Workshop storage'); });
    const create = [...picker.querySelectorAll('[role="option"]')].find((option) => option.textContent?.includes('as a product category'))!;
    expect(create).toBeTruthy();
    await act(async () => create.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })));
    expect(add).toHaveBeenCalledWith('prodcat', expect.objectContaining({ name: 'Workshop storage' }));
    expect(categories()).toEqual(['Accessories', 'Electronics', 'Gifts', 'Workshop storage']);
    await act(async () => search.form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(patch, host.querySelector('.modal > p')?.textContent ?? undefined).toHaveBeenCalledWith('bud', item.id, expect.objectContaining({ pcatg: ['Accessories', 'Electronics', 'Gifts', 'Workshop storage'] }));
  } finally {
    patch.mockRestore();
    add.mockRestore();
    delete rows.prodcat;
    await act(async () => root.unmount());
    host.remove();
  }
});

it('keeps a separate drag-and-drop order for Budget Buy ASAP', async () => {
  const { Budget } = await import('@/components/pages/finance');
  const original = rows.bud;
  rows.bud = [
    { id: 1, name: 'Tyres', important: true, urgent: true, ord: 0 },
    { id: 2, name: 'Battery', important: true, urgent: true, ord: 1 },
    { id: 3, name: 'Wipers', important: true, ord: 2 },
  ];
  const patch = vi.spyOn(store, 'patch').mockImplementation((key, id, fields) => {
    rows[key as string] = rows[key as string].map((row) => row.id === id ? { ...row, ...(fields as object) } : row);
  });
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  localStorage.setItem('lifemgr-view-bud', 'table');
  try {
    await act(async () => root.render(h(Budget)));
    const asap = [...host.querySelectorAll('button')].find((button) => button.textContent?.includes('Buy ASAP'))!;
    await act(async () => asap.click());
    const items = () => [...host.querySelectorAll('tbody tr[draggable=true]')];
    expect(items()).toHaveLength(2);
    expect(items()[0].textContent).toContain('Battery');
    const drag = (type: string) => Object.assign(new Event(type, { bubbles: true, cancelable: true }), { dataTransfer: { effectAllowed: '' } });
    await act(async () => {
      items()[1].dispatchEvent(drag('dragstart'));
      items()[0].dispatchEvent(drag('drop'));
    });
    expect(rows.bud).toMatchObject([{ asapOrder: 0, ord: 0 }, { asapOrder: 1, ord: 1 }, { ord: 2 }]);
    expect(patch).not.toHaveBeenCalledWith('bud', 3, expect.anything());
    await act(async () => root.render(h(Budget)));
    expect(items()[0].textContent).toContain('Tyres');
  } finally {
    await act(async () => root.unmount());
    host.remove();
    localStorage.removeItem('lifemgr-view-bud');
    history.replaceState(null, '', window.location.pathname);
    patch.mockRestore();
    rows.bud = original;
  }
});
