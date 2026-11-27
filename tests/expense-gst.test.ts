// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { expenseGstRate, gstAmounts } from '@/lib/expenseGst';
import { today } from '@/lib/util';

const { store, rows } = vi.hoisted(() => {
  const rows: Record<string, any[]> = {};
  return { rows, store: { S: { prof: {}, me: {} }, list: (key: string) => rows[key] || [], add: vi.fn(), patch: vi.fn() } };
});
vi.mock('@/lib/store', async (original) => ({ ...await original<object>(), useStore: () => store }));

it('backs GST out of inclusive totals and respects explicit rates', () => {
  expect(gstAmounts(350, 18, true)).toEqual({ tax: 53.39, net: 296.61, gross: 350 });
  expect(gstAmounts(350, 18, false)).toEqual({ tax: 63, net: 350, gross: 413 });
  expect(expenseGstRate({ desc: 'Airtel phone recharge' })).toBe(18);
  expect(expenseGstRate({ cat: 'Utility › Mobile recharge', gstRate: '0' })).toBe(0);
  expect(expenseGstRate({ merch: 'Airtel', desc: 'WiFi router' })).toBeNull();
});

it('adds inclusive and exclusive expenses and reopens the exclusive base amount', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) as any;
  const { Crud } = await import('@/components/Crud');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  let api: any;
  const amountForm = () => host.querySelector<HTMLInputElement>('input[name="amt"]')!.form!;
  const submit = async (form: HTMLFormElement) => {
    await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  };
  try {
    await act(async () => root.render(h(Crud, { k: 'exp', empty: '', editable: true, controller: (value) => { api = value; } })));
    await act(async () => api.add({ desc: 'Airtel phone recharge', pay: 'Cash', amt: '350' }));
    const inclusive = amountForm();
    expect(inclusive.querySelector<HTMLInputElement>('input[name="gstInclusive"]')?.checked).toBe(true);
    expect(inclusive.querySelector('output')?.textContent).toContain('₹53.39 tax');
    await submit(inclusive);
    expect(store.add).toHaveBeenLastCalledWith('exp', expect.objectContaining({ amt: 350, gstInclusive: true }));

    await act(async () => api.add({ desc: 'Airtel phone recharge', pay: 'Cash', amt: '350' }));
    const exclusive = amountForm();
    await act(async () => exclusive.querySelector<HTMLInputElement>('input[name="gstInclusive"]')!.click());
    expect(exclusive.querySelector('output')?.textContent).toContain('₹413.00 total');
    await submit(exclusive);
    const saved = store.add.mock.calls.at(-1)?.[1];
    expect(saved).toMatchObject({ amt: 413, gstInclusive: false, gstRate: '18' });

    await act(async () => api.edit(saved));
    expect(amountForm().querySelector<HTMLInputElement>('input[name="amt"]')?.value).toBe('350');
    await submit(amountForm());
    expect(store.patch).toHaveBeenLastCalledWith('exp', saved.id, expect.objectContaining({ amt: 413 }));
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});

it('shows known GST by rate and counts expenses with an unknown rate', async () => {
  rows.exp = [
    { id: 1, date: today(), desc: 'Airtel phone recharge', amt: 350 },
    { id: 2, date: today(), desc: 'Groceries', amt: 300 },
  ];
  try {
    const { ExpenseAnalytics } = await import('@/components/pages/finance');
    const html = renderToString(h(ExpenseAnalytics));
    expect(html).toContain('Estimated GST on expenses');
    expect(html).toContain('₹53.39');
    expect(html).toContain('1 expense has an unknown GST rate');
  } finally {
    delete rows.exp;
  }
});
