// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { budgetEmi, budgetEmiAmount, budgetEmiTotalAmount, budgetPayType } from '@/lib/budgetEmi';
import { budPrice } from '@/lib/budprice';
import { bulkChanges } from '@/components/BulkBudget';
import { planImport, tableFromCSV } from '@/lib/budget-import';
import { C } from '@/lib/config';
import { costPerUse, habBudgetPatch, habitFromBudget } from '@/lib/habbudget';
import { needsToday, renewals } from '@/lib/today';
import { moneyFine, today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const storeRows: Record<string, any[]> = {
  bud: [],
  exp: [],
  bank: [{ id: 1, bank: 'HDFC', acc: '12345678', bal: 10000 }],
  ven: [],
  bag: [],
  sw: [],
  plc: [],
  hab: [],
  cdoc: [],
};

const add = vi.fn((k: string, row: any) => {
  storeRows[k] = [...(storeRows[k] || []), row];
});
const patch = vi.fn((k: string, id: any, changes: any) => {
  storeRows[k] = (storeRows[k] || []).map((r) => (r.id === id ? { ...r, ...changes } : r));
});

const store: any = {
  S: { prof: {}, me: {} },
  list: (k: string) => storeRows[k] || [],
  add,
  del: vi.fn(),
  patch,
  setKey: vi.fn(),
  replaceAll: vi.fn(),
  vault: 'off',
};

vi.mock('@/lib/store', async (original) => ({ ...(await original<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (original) => ({ ...(await original<any>()), useScope: () => 'life' }));

afterEach(() => {
  storeRows.bud = [];
  storeRows.exp = [];
  storeRows.act = [];
  add.mockClear();
  patch.mockClear();
  localStorage.clear();
});

describe('budget payment type schema & operations', () => {
  it('defines Payment type with Cash, Free and EMI in Budget Main section', () => {
    const payType = C.bud.f.find((f) => f.n === 'payType')!;
    expect(payType).toMatchObject({ l: 'Payment type', t: 'select', o: ['Cash', 'Free', 'EMI'], default: 'Cash', filter: true });
    const main = C.bud.sections!.find(([title]) => title.includes('Main'))![1];
    expect(main).toContain('payType');
  });

  it('normalizes payment types and calculates Cash, Free and EMI amounts correctly', async () => {
    const { amountPerDay, buyToday, costBreakdown, monthlyCost } = await import('@/components/pages/finance');

    const freeItem = { id: 1, name: 'Public Park', payType: 'Free', cur: 500, lim: 500, rec: 'Monthly', mday: new Date().getDate(), sw: 1 };
    expect(budgetPayType(freeItem)).toBe('Free');
    expect(budgetPayType({ emiTotal: 12 })).toBe('EMI');
    expect(budgetPayType({})).toBe('Cash');
    expect(budPrice(freeItem)).toBe(0);
    expect(monthlyCost(freeItem)).toBe(0);
    expect(amountPerDay(freeItem)).toBe(0);
    expect(buyToday(freeItem)).toBe(false);
    expect(costBreakdown(freeItem, 500)).toEqual([]);
    expect(costPerUse({ ...freeItem, use: 'Daily' })).toBe(0);
    expect(habBudgetPatch(freeItem, { name: 'Walk', rec: 'Daily' })).toEqual({ use: 'Daily', useDays: [] });
    expect(habitFromBudget(freeItem).cost).toBe('');

    const emiItem = { id: 2, name: 'Laptop', payType: 'EMI', rec: 'One-time', lim: 60000, emiTotal: 12, emiAmount: 5000 };
    expect(budgetEmiAmount(emiItem)).toBe(5000);
    expect(budgetEmiTotalAmount(emiItem)).toBe(60000);
    expect(monthlyCost(emiItem)).toBe(5000);
    expect(amountPerDay(emiItem)).toBe(5000);
    expect(monthlyCost(emiItem, [{ bud: 2, emiPaid: 12 }])).toBe(0);
    expect(monthlyCost(emiItem, [{ bud: 2, emiPaid: 4 }])).toBe(5000);

    const cashItem = { id: 3, name: 'Rent', payType: 'Cash', rec: 'Monthly', lim: 15000 };
    expect(monthlyCost(cashItem)).toBe(15000);
    expect(budgetEmi({ ...emiItem, payType: 'Cash' }, [{ bud: 2, emiPaid: 2 }])).toBeNull();
  });

  it('skips Free budgets and completed EMIs in Today reminders, and shows EMI instalment amount on due bills', () => {
    const todayDate = today();
    const dayOfMonth = Number(todayDate.slice(8, 10));
    const list = (k: string) => ({
      bud: [
        { id: 1, name: 'Free tool', payType: 'Free', rec: 'Monthly', mday: dayOfMonth, lim: 999, sw: 5 },
        { id: 2, name: 'Free gym', payType: 'Free', rec: 'Monthly', mday: dayOfMonth, lim: 999 },
        { id: 3, name: 'Phone EMI', payType: 'EMI', rec: 'Monthly', mday: dayOfMonth, lim: 24000, emiTotal: 12, emiAmount: 2000 },
        { id: 4, name: 'Paid off TV', payType: 'EMI', rec: 'Monthly', mday: dayOfMonth, lim: 12000, emiTotal: 6, emiAmount: 2000 },
      ],
      exp: [{ id: 10, bud: 4, emiPaid: 6, date: '2025-01-01' }],
    } as Record<string, any[]>)[k] || [];

    expect(renewals(list, todayDate)).toEqual([]);
    const bills = needsToday(list, todayDate);
    expect(bills.map((b) => b.title)).toEqual(['Phone EMI']);
    expect(bills[0].detail).toContain('2,000');
  });

  it('clears prices/EMIs on bulk payment type change, supports important/urgent, and imports payment type from spreadsheets', () => {
    expect(bulkChanges({ payType: 'Free' })).toMatchObject({ payType: 'Free', lim: 0, cur: '', min: '', ideal: '', emiTotal: '', emiAmount: '', rec: '' });
    expect(bulkChanges({ payType: 'Cash' })).toEqual({ payType: 'Cash', emiDownPayment: '', emiTotal: '', emiAmount: '' });
    expect(bulkChanges({ important: 'Yes', urgent: 'No' })).toEqual({ important: true, urgent: false });
    expect(bulkChanges({ important: 'No', urgent: 'Yes' })).toEqual({ important: false, urgent: true });

    const table = tableFromCSV('Name,Category,Payment Type,Unit Price,Quantity\nOpen Source IDE,Tools,Free,500,1\nBike,Transport,EMI,100000,1');
    const plan = planImport(table, [], [{ name: 'Tools' }, { name: 'Transport' }], { share: 'Personal' }, 1);
    expect(plan.rows[0]).toMatchObject({ name: 'Open Source IDE', payType: 'Free', lim: 0, rec: '' });
    expect(plan.rows[0].ideal).toBeUndefined();
    expect(plan.rows[1]).toMatchObject({ name: 'Bike', payType: 'EMI', lim: 100000 });
  });
});

describe('budget payment type UI workflows', () => {
  it('creates or links an Activity list entry when a Budget item is marked as an activity', async () => {
    window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) as any;
    const { Budget } = await import('@/components/pages/finance');
    const { setFieldValue } = await import('@/components/Crud');
    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    const form = () => host.querySelector<HTMLFormElement>('.modal form')!;
    const submit = () => act(async () => form().dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    const start = async (name: string, useName = true) => {
      await act(async () => host.querySelector<HTMLButtonElement>('.addbtn')!.click());
      await act(async () => setFieldValue(form().elements.namedItem('name') as HTMLInputElement, name));
      expect(form().querySelector<HTMLElement>('[data-f="activityKey"]')!.hidden).toBe(false);
      if (useName) await act(async () => (form().elements.namedItem('activitySync') as HTMLInputElement).click());
    };
    storeRows.act = [{ id: 8, name: 'Morning exercise', share: 'Personal' }];
    try {
      await act(async () => root.render(h(Budget)));
      await start('Swimming lesson');
      (form().elements.namedItem('photo__url') as HTMLInputElement).value = 'https://example.com/swimming.png';
      (form().elements.namedItem('notes') as HTMLTextAreaElement).value = 'Lessons at the community pool';
      await submit();
      expect(storeRows.bud[0]).toMatchObject({ activityKey: 'swimming lesson', activitySync: true, activityFromBudget: true });
      expect(storeRows.act).toContainEqual(expect.objectContaining({
        name: 'Swimming lesson', notes: 'Lessons at the community pool', photo: expect.objectContaining({ url: 'https://example.com/swimming.png' }),
      }));

      await start('Gym fee', false);
      await act(async () => form().querySelector<HTMLInputElement>('[aria-label="Activity list entry"]')!.focus());
      const existing = [...form().querySelectorAll('[role="option"]')].find((option) => option.textContent === 'Morning exercise')!;
      await act(async () => existing.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
      await submit();
      expect(storeRows.bud[1]).toMatchObject({ name: 'Gym fee', activityKey: 'morning exercise', activitySync: true });
      expect(storeRows.act).toHaveLength(2);

      await start('Morning exercise');
      await submit();
      expect(host.textContent).toContain('That activity already has a linked Budget item.');
      expect(storeRows.bud).toHaveLength(2);
    } finally {
      await act(async () => root.unmount());
      host.remove();
    }
  });

  it('syncs a Budget item’s changed cover and description to the linked Activity list entry', async () => {
    window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) as any;
    const { Budget } = await import('@/components/pages/finance');
    const { ActivityList } = await import('@/components/pages/activities');
    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    const photo = { id: 'bud-34-photo', url: 'https://example.com/old.png' };
    const linked = { id: 34, name: 'Gym fee', rec: 'Weekly', share: 'Personal', kind: 'Service',
      activityKey: 'morning exercise', activitySync: true, activityFromBudget: true, notes: 'Old description', photo };
    storeRows.bud = [linked];
    storeRows.act = [{ id: 8, name: 'Morning Exercise', notes: 'Old description', share: 'Personal', photo }];
    let edit: (row: any) => void = () => {};
    try {
      await act(async () => root.render(h(Budget, { editorOnly: true, controller: (api) => { edit = api.edit; } })));
      await act(async () => edit(linked));
      const form = host.querySelector<HTMLFormElement>('.modal form')!;
      (form.elements.namedItem('photo__url') as HTMLInputElement).value = 'https://example.com/updated.png';
      (form.elements.namedItem('notes') as HTMLTextAreaElement).value = 'Bring a yoga mat';
      await act(async () => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
      expect(storeRows.bud[0]).toMatchObject({ name: 'Gym fee', rec: 'Weekly' });
      expect(storeRows.act).toEqual([expect.objectContaining({
        id: 8, name: 'Morning Exercise', notes: 'Bring a yoga mat', photo: expect.objectContaining({ url: 'https://example.com/updated.png' }),
      })]);
      await act(async () => root.render(h(ActivityList)));
      expect(host.textContent).toContain('Bring a yoga mat');
      expect(host.querySelector('.actlist img.logo')?.getAttribute('src')).toBe('https://example.com/updated.png');
    } finally {
      await act(async () => root.unmount());
      host.remove();
    }
  });

  it('shows the selected Activity list entry when editing a Budget item linked from Activity list', async () => {
    window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) as any;
    const { Budget } = await import('@/components/pages/finance');
    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    storeRows.act = [{ id: 8, name: 'Morning Exercise', share: 'Personal' }];
    const linked = { id: 34, name: 'Morning Exercise', rec: 'Weekly', share: 'Personal', kind: 'Service', activityKey: 'morning exercise', activitySync: true };
    storeRows.bud = [linked];
    let edit: (row: any) => void = () => {};
    try {
      await act(async () => root.render(h(Budget, { editorOnly: true, controller: (api) => { edit = api.edit; } })));
      await act(async () => edit(linked));
      const form = host.querySelector<HTMLFormElement>('.modal form')!;
      expect(form.querySelector<HTMLElement>('[data-f="activityKey"]')?.hidden).toBe(false);
      expect(form.querySelector<HTMLInputElement>('[aria-label="Activity list entry"]')?.value).toBe('Morning Exercise');
      expect((form.elements.namedItem('activitySync') as HTMLInputElement).checked).toBe(true);
      await act(async () => (form.elements.namedItem('activitySync') as HTMLInputElement).click());
      expect(form.querySelector<HTMLInputElement>('[aria-label="Activity list entry"]')?.value).toBe('');
      await act(async () => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
      expect(storeRows.bud[0]).toMatchObject({ activityKey: '', activitySync: false });
    } finally {
      await act(async () => root.unmount());
      host.remove();
    }
  });

  it('adapts the Add Budget form for Cash, Free, and EMI and updates cards and Monthly budget sheet', async () => {
    (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
    const { Budget } = await import('@/components/pages/finance');
    const { setFieldValue } = await import('@/components/Crud');
    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);

    const setSelect = async (el: HTMLSelectElement, val: string) => {
      await act(async () => {
        el.value = val;
        el.dispatchEvent(new Event('change', { bubbles: true }));
      });
    };

    try {
      await act(async () => root.render(h(Budget)));
      await act(async () => host.querySelector<HTMLButtonElement>('.addbtn')!.click());

      const form = host.querySelector<HTMLFormElement>('.modal form')!;
      const control = (n: string) => form.elements.namedItem(n) as HTMLInputElement | HTMLSelectElement;
      const wrap = (n: string) => form.querySelector<HTMLElement>(`[data-f="${n}"]`)!;

      // Default is Cash: price & rec shown, EMI hidden
      expect(control('payType').value).toBe('Cash');
      expect(wrap('cur').hidden).toBe(false);
      expect(wrap('rec').hidden).toBe(false);
      expect(wrap('emiDownPayment').hidden).toBe(true);
      expect(wrap('emiTotal').hidden).toBe(true);
      expect(wrap('emiAmount').hidden).toBe(true);

      // Fill a Cash price then switch to Free: prices & rec hide and clear, saves lim: 0
      await act(async () => setFieldValue(control('name') as HTMLInputElement, 'Library Card'));
      await act(async () => setFieldValue(control('cur') as HTMLInputElement, '250'));
      expect(control('lim').value).toBe('250');

      await setSelect(control('payType') as HTMLSelectElement, 'Free');
      expect(wrap('cur').hidden).toBe(true);
      expect(wrap('rec').hidden).toBe(true);
      expect(wrap('emiDownPayment').hidden).toBe(true);
      expect(wrap('emiTotal').hidden).toBe(true);
      expect(control('cur').value).toBe('');
      expect(control('lim').value).toBe('');

      await act(async () => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
      const savedFree = add.mock.calls.find(([k]) => k === 'bud')?.[1];
      expect(savedFree).toMatchObject({ name: 'Library Card', payType: 'Free', lim: 0, rec: '' });

      // Open Add again for EMI: cur + emiTotal auto-fills emiAmount; without cur, emiTotal * emiAmount fills lim
      await act(async () => host.querySelector<HTMLButtonElement>('.addbtn')!.click());
      const form2 = host.querySelector<HTMLFormElement>('.modal form')!;
      const c2 = (n: string) => form2.elements.namedItem(n) as HTMLInputElement | HTMLSelectElement;
      const w2 = (n: string) => form2.querySelector<HTMLElement>(`[data-f="${n}"]`)!;

      await act(async () => setFieldValue(c2('name') as HTMLInputElement, 'Washing Machine'));
      await setSelect(c2('payType') as HTMLSelectElement, 'EMI');
      expect(w2('emiDownPayment').hidden).toBe(false);
      expect(w2('emiTotal').hidden).toBe(false);
      expect(w2('emiAmount').hidden).toBe(false);

      // Submitting EMI without emiTotal shows validation error
      await act(async () => form2.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
      expect(host.textContent).toContain('Total EMI instalments is needed.');

      // First verify cur + emiTotal auto-fills emiAmount, then clearing cur computes lim from emiTotal * emiAmount
      await act(async () => setFieldValue(c2('cur') as HTMLInputElement, '36000'));
      await act(async () => setFieldValue(c2('emiTotal') as HTMLInputElement, '12'));
      expect(c2('emiAmount').value).toBe('3000');

      await act(async () => setFieldValue(c2('cur') as HTMLInputElement, ''));
      await act(async () => setFieldValue(c2('emiAmount') as HTMLInputElement, '2500'));
      expect(c2('lim').value).toBe('30000');
      await act(async () => setFieldValue(c2('emiDownPayment') as HTMLInputElement, '-5000'));
      await act(async () => form2.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
      expect(host.textContent).toContain('Down payment paid must be zero or more.');
      await act(async () => setFieldValue(c2('emiDownPayment') as HTMLInputElement, '5000'));

      await act(async () => form2.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
      const savedEmi = add.mock.calls.filter(([k]) => k === 'bud').pop()?.[1];
      expect(savedEmi).toMatchObject({ name: 'Washing Machine', payType: 'EMI', emiDownPayment: 5000, emiTotal: 12, emiAmount: 2500, lim: 30000 });

      // Cards show Free and EMI info; Monthly budget sheet plans ₹0 for Free and ₹2,500 for EMI
      expect(host.textContent).toContain('🆓 Free');
      expect(host.textContent).toContain('💳 EMI');
      expect(host.textContent).toContain('12 of 12');

      const sheetTab = [...host.querySelectorAll('button')].find((b) => b.textContent?.includes('Monthly budget sheet'))!;
      await act(async () => sheetTab.click());
      const rows = [...host.querySelectorAll('[aria-label="Monthly budget sheet"] tbody tr')];
      const freeRow = rows.find((r) => r.textContent?.includes('Library Card'))!;
      const emiRow = rows.find((r) => r.textContent?.includes('Washing Machine'))!;
      expect(freeRow.textContent).toContain('Free');
      expect(freeRow.textContent).toContain(moneyFine(0));
      expect(emiRow.textContent).toContain('EMI (Monthly)');
      expect(emiRow.textContent).toContain(moneyFine(2500));
    } finally {
      await act(async () => root.unmount());
      host.remove();
    }
  });

  it('rejects EMI instalments on Expenses when the budget payment type is Cash or Free', async () => {
    (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
    storeRows.bud = [{ id: 50, name: 'Headphones', share: 'Personal', payType: 'Cash', cat: 'Tech', rec: 'One-time', lim: 5000, emiTotal: 5, emiAmount: 1000 }];
    const { Expenses } = await import('@/components/pages/finance');
    const { setFieldValue } = await import('@/components/Crud');
    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);

    try {
      await act(async () => root.render(h(Expenses)));
      await act(async () => host.querySelector<HTMLButtonElement>('.addbtn')!.click());
      const desc = host.querySelector<HTMLInputElement>('.modal input[name="desc"]')!;
      const form = desc.form!;
      await act(async () => setFieldValue(desc, 'Headphones'));
      await act(async () => setFieldValue(form.elements.namedItem('emiPaid') as HTMLInputElement, '1'));
      await act(async () => setFieldValue(form.elements.namedItem('amt') as HTMLInputElement, '1000'));
      (form.elements.namedItem('pay') as HTMLSelectElement).value = 'Cash';
      await act(async () => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
      expect(host.textContent).toContain('Choose a Budget item with an EMI plan or clear the instalments paid field.');
      expect(add).not.toHaveBeenCalledWith('exp', expect.anything());
    } finally {
      await act(async () => root.unmount());
      host.remove();
    }
  });

  it('shows Payment type in Main when editing a legacy Budget item without prepBud and bulk edits important and urgent', async () => {
    (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
    const { Crud } = await import('@/components/Crud');
    const { BulkBudget } = await import('@/components/BulkBudget');
    const item = { id: 77, name: 'Desk', share: 'Personal', rec: 'Monthly', lim: 2000 };
    storeRows.bud = [item];
    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    let api: any;
    try {
      await act(async () => root.render(h(Crud as any, { k: 'bud', empty: '', editable: true, controller: (v: any) => { api = v; } })));
      await act(async () => api.edit(item));
      const form = host.querySelector<HTMLFormElement>('.modal form')!;
      const payWrap = form.querySelector<HTMLElement>('[data-f="payType"]')!;
      const paySelect = form.elements.namedItem('payType') as HTMLSelectElement;
      expect(payWrap.hidden).toBe(false);
      expect(payWrap.closest('fieldset')?.querySelector('legend')?.textContent).toContain('Main');
      expect(paySelect.value).toBe('Cash');

      const done = vi.fn();
      await act(async () => root.render(h(BulkBudget, { rows: [item], onDone: done })));
      await act(async () => host.querySelector<HTMLButtonElement>('button')!.click());
      const selectFor = (labelText: string) => [...host.querySelectorAll('label')].find((l) => l.textContent?.includes(labelText))!.querySelector('select') as HTMLSelectElement;
      await act(async () => {
        const imp = selectFor('Important?');
        imp.value = 'Yes';
        imp.dispatchEvent(new Event('change', { bubbles: true }));
        const urg = selectFor('Urgent?');
        urg.value = 'No';
        urg.dispatchEvent(new Event('change', { bubbles: true }));
      });
      await act(async () => ([...host.querySelectorAll('button')].find((b) => b.textContent?.includes('Change 1 item'))!).click());
      expect(patch).toHaveBeenCalledWith('bud', 77, expect.objectContaining({ important: true, urgent: false }));
      expect(done).toHaveBeenCalledOnce();
    } finally {
      await act(async () => root.unmount());
      host.remove();
    }
  });
});
