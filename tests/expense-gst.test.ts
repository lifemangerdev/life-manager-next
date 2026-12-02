// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { expenseGstRate, gstAmounts, productCategoryGstRates } from '@/lib/expenseGst';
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
  expect(productCategoryGstRates([' BOOKS ', 'Equipment'], [{ name: 'Books', gstRate: 0 }, { name: 'Equipment', gstRate: '' }])).toEqual([0]);
});

it('creates a product category from Add expense and selects it on that expense', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) as any;
  const { Crud, setFieldValue } = await import('@/components/Crud');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  let api: any;
  store.add.mockClear();
  try {
    await act(async () => root.render(h(Crud, { k: 'exp', empty: '', editable: true, controller: (value) => { api = value; } })));
    await act(async () => api.add({ desc: 'Storage trays', pay: 'Cash', amt: '100' }));
    const search = host.querySelector<HTMLInputElement>('[placeholder="Search product categories"]')!;
    await act(async () => { search.focus(); setFieldValue(search, 'Workshop storage'); });
    await act(async () => search.blur());
    expect(store.add).not.toHaveBeenCalled();
    await act(async () => search.focus());
    const create = [...host.querySelectorAll('[role="option"]')].find((option) => option.textContent?.includes('as a product category'))!;
    await act(async () => create.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })));
    expect(store.add).toHaveBeenCalledWith('prodcat', expect.objectContaining({ name: 'Workshop storage' }));
    expect(new FormData(search.form!).getAll('pcatg')).toEqual(['Workshop storage']);
    await act(async () => search.form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(store.add).toHaveBeenLastCalledWith('exp', expect.objectContaining({ pcatg: ['Workshop storage'] }));
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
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

it('uses the selected product category GST on an expense unless the invoice rate is entered', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) as any;
  const { Crud } = await import('@/components/Crud');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  rows.prodcat = [{ id: 1, name: 'Stationery', gstRate: '5' }];
  let api: any;
  try {
    await act(async () => root.render(h(Crud, { k: 'exp', empty: '', editable: true, controller: (value) => { api = value; } })));
    for (const override of ['', '12']) {
      await act(async () => api.add({ desc: 'Notebook', pay: 'Cash', amt: '100' }));
      const form = host.querySelector<HTMLInputElement>('input[name="amt"]')!.form!;
      await act(async () => form.querySelector<HTMLInputElement>('input[placeholder="Search product categories"]')!.focus());
      const option = [...form.querySelectorAll('[role="option"]')].find((item) => item.textContent?.includes('Stationery'));
      expect(option?.textContent).toContain('5% GST');
      await act(async () => option!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
      expect(form.querySelector('output')?.textContent).toContain('5% GST (product category)');
      if (override) {
        await act(async () => form.querySelector<HTMLInputElement>('[data-f="gstRate"] input[role="combobox"]')!.focus());
        const rate = [...form.querySelectorAll('[data-f="gstRate"] [role="option"]')].find((item) => item.textContent?.trim() === override)!;
        await act(async () => rate.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
        await act(async () => form.querySelector<HTMLInputElement>('input[name="gstInclusive"]')!.click());
      }
      await act(async () => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
      expect(store.add).toHaveBeenLastCalledWith('exp', expect.objectContaining({
        pcatg: ['Stationery'], gstRate: override || '5', amt: override ? 112 : 100,
      }));
    }
  } finally {
    delete rows.prodcat;
    await act(async () => root.unmount());
    host.remove();
  }
});

it('offers document names in the expense picker and saves the matching document link', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) as any;
  const { Crud, setFieldValue } = await import('@/components/Crud');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  rows.cdoc = [
    { id: 46, title: 'Shop licence', by: 'Local council' },
    { id: 47, title: 'Shop licence', by: 'State office', no: 'private-number' },
  ];
  let api: any;
  const name = () => host.querySelector<HTMLInputElement>('input[name="desc"]')!;
  const submit = () => act(async () => name().form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  try {
    await act(async () => root.render(h(Crud, { k: 'exp', empty: '', editable: true, controller: (value) => { api = value; } })));
    await act(async () => api.add({ pay: 'Cash', amt: '100' }));
    await act(async () => name().focus());
    const matching = [...host.querySelectorAll('[role="option"]')].filter((item) => item.textContent?.includes('Shop licence'));
    expect(matching).toHaveLength(2);
    const option = matching.find((item) => item.textContent?.includes('State office'))!;
    expect(option.textContent).toContain('📄 Document');
    expect(option.textContent).not.toContain('private-number');
    await act(async () => option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
    await submit();
    const saved = store.add.mock.calls.at(-1)?.[1];
    expect(saved).toMatchObject({ desc: 'Shop licence', doc: 47 });

    await act(async () => api.add({ desc: 'Shop licence', pay: 'Cash', amt: '100' }));
    await submit();
    expect(store.add).toHaveBeenLastCalledWith('exp', expect.objectContaining({ desc: 'Shop licence', doc: null }));

    rows.cdoc[1].title = 'Renewed shop licence';
    await act(async () => api.edit(saved));
    await submit();
    expect(store.patch).toHaveBeenLastCalledWith('exp', saved.id, expect.objectContaining({ doc: 47 }));

    await act(async () => api.edit(saved));
    await act(async () => setFieldValue(name(), 'Office supplies'));
    await submit();
    expect(store.patch).toHaveBeenLastCalledWith('exp', saved.id, expect.objectContaining({ desc: 'Office supplies', doc: null }));
  } finally {
    delete rows.cdoc;
    await act(async () => root.unmount());
    host.remove();
  }
});
