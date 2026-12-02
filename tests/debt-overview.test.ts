// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { withDebtBalances } from '@/lib/debts';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  debt: [
    { id: 1, name: 'Car loan', gb: '👍 Good debt', direction: 'Owed', orig: 100000, bal: 60000, rate: 9, pay: 5000, payType: 'Monthly', share: 'Personal' },
    { id: 2, name: 'Card', gb: '👎 Bad debt', direction: 'Owed', orig: 20000, bal: 20000, rate: 36, share: 'Personal', due: '2020-01-01' },
    { id: 3, name: 'Ravi', direction: 'Lent', orig: 5000, bal: 3000, share: 'Personal' },
  ],
};
const store: any = { S: { prof: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🗺️ Debt › Overview: owed, owed to you, net, first to pay, and each debt’s progress', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const fin = await import('@/components/pages/finance');
  const Debts = (fin as any).Debts || (fin as any).Debt;
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Debts)); });
  const ov = [...el.querySelectorAll('[role=tab], .sub button')].find((b) => /Overview/.test(b.textContent || '')) as HTMLButtonElement;
  expect(ov).toBeTruthy();
  await act(async () => { ov.click(); });
  const txt = el.textContent || '';
  expect(txt).toContain('You owe');
  expect(txt).toMatch(/Pay\s*Card\s*first/);
  expect(txt).toContain('40% paid back');
  expect(el.querySelectorAll('.debt-ov-row').length).toBe(3);
  expect(el.querySelector('.debt-late')?.textContent).toMatch(/was due.+\d+ days overdue/);
  const { C } = await import('@/lib/config');
  expect(C.debt.f.find((f) => f.n === 'date')!.l).toBe('First taken on');
  expect(C.debt.f.find((f) => f.n === 'due')).toMatchObject({ l: 'Due / deadline', t: 'date' });
  expect(C.debt.f.find((f) => f.n === 'gb')).toMatchObject({ must: true, hideWhen: ['direction', ['Lent']] });
  expect(txt).toContain('👎 Bad debt');
});

it('archives an owed debt, removes it from the active overview, and restores it with its balance', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Debt } = await import('@/components/pages/finance');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const original = rows.debt;
  const patch = vi.spyOn(store, 'patch').mockImplementation((_key, id, changes) => {
    rows.debt = rows.debt.map((debt) => debt.id === id ? { ...debt, ...(changes as object) } : debt);
  });
  try {
    await act(async () => root.render(h(Debt)));
    const debtsTab = [...host.querySelectorAll<HTMLButtonElement>('button')].find((button) => button.textContent?.trim() === '🤝 Debts')!;
    await act(async () => debtsTab.click());
    const button = (label: string) => host.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`);
    await act(async () => button('Archive Card')!.click());
    await act(async () => root.render(h(Debt)));
    expect(button('Archive Card')).toBeNull();
    expect(rows.debt.find((debt) => debt.id === 2)).toMatchObject({ arch: true, bal: 20000 });
    const overview = [...host.querySelectorAll<HTMLButtonElement>('button')].find((button) => button.textContent?.includes('Overview'))!;
    await act(async () => overview.click());
    expect(host.querySelector('.debt-ov')?.textContent).not.toContain('Card');
    await act(async () => debtsTab.click());
    const status = (view: string) => [...host.querySelectorAll<HTMLButtonElement>('[aria-label="Debt status"] button')]
      .find((item) => item.textContent === view)!;
    await act(async () => status('History').click());
    await act(async () => button('Restore Card')!.click());
    await act(async () => root.render(h(Debt)));
    expect(button('Restore Card')).toBeNull();
    await act(async () => status('Active').click());
    expect(button('Archive Card')).toBeTruthy();
    expect(rows.debt.find((debt) => debt.id === 2)).toMatchObject({ arch: false, bal: 20000 });
  } finally {
    await act(async () => root.unmount());
    host.remove();
    rows.debt = original;
    patch.mockRestore();
  }
});

it.each([['Owed', 'Card', 2, 20000], ['Lent', 'Ravi', 3, 3000]] as const)('marks a debt as cleared and reopens it in %s', async (direction, name, id, balance) => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Debt } = await import('@/components/pages/finance');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const original = rows.debt;
  const patch = vi.spyOn(store, 'patch').mockImplementation((_key, debtId, changes) => {
    const previous = { debt: rows.debt, exp: [], inc: [{ repay: 3, amt: 2000 }] };
    rows.debt = withDebtBalances(previous, {
      ...previous,
      debt: previous.debt.map((debt) => debt.id === debtId ? { ...debt, ...(changes as object) } : debt),
    }).debt;
  });
  try {
    await act(async () => root.render(h(Debt)));
    await act(async () => [...host.querySelectorAll<HTMLButtonElement>('button')].find((button) => button.textContent?.trim() === '🤝 Debts')!.click());
    await act(async () => [...host.querySelectorAll<HTMLButtonElement>('[aria-label="Debt direction"] button')]
      .find((button) => button.textContent?.endsWith(direction))!.click());
    const action = (label: string) => host.querySelector<HTMLButtonElement>(`button[aria-label="${label}: ${name}"]`)!;
    await act(async () => action('Mark as cleared').click());
    await act(async () => root.render(h(Debt)));
    expect(rows.debt.find((debt) => debt.id === id)).toMatchObject({ cleared: true, bal: 0 });
    expect(action('Reopen')).toBeNull();
    const status = (view: string) => [...host.querySelectorAll<HTMLButtonElement>('[aria-label="Debt status"] button')]
      .find((button) => button.textContent === view)!;
    await act(async () => status('History').click());
    expect(host.textContent).toContain('✓ Cleared');
    await act(async () => action('Reopen').click());
    await act(async () => root.render(h(Debt)));
    expect(action('Reopen')).toBeNull();
    await act(async () => status('Active').click());
    expect(action('Mark as cleared')).toBeTruthy();
    expect(rows.debt.find((debt) => debt.id === id)).toMatchObject({ cleared: false, bal: balance });
  } finally {
    await act(async () => root.unmount());
    host.remove();
    rows.debt = original;
    patch.mockRestore();
  }
});
