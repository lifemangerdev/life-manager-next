// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { money } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  bud: [
    { id: 1, name: 'Notebook', cur: 50, qty: 2, share: 'Personal', rec: 'Monthly', pcatg: ['Stationery'], area: 'Study', lim: 100 },
    { id: 2, name: 'Headphones', share: 'Personal', rec: 'One-time', pcatg: ['Electronics', 'Music'], area: 'Health › Fitness', lim: 3000 },
    { id: 3, name: 'Netflix', share: 'Personal', rec: 'Yearly', lim: 1500 },
  ],
  pcat: [{ id: 1, name: 'Study', icon: '📚' }, { id: 2, name: 'Health', icon: '💪', subs: ['Fitness'] }],
};
const patch = vi.fn();
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'life' }));

const cards = (el: Element): [string, (string | null)[]][] => [...el.querySelectorAll('.role-c')].map((g) => [g.querySelector('h4')!.textContent!.replace(/\s+\d+$/, '').replace(/\d+$/, '').trim(), [...g.querySelectorAll('.role-n')].map((n) => n.lastElementChild!.textContent)]);

it('Budget offers views by life area and payment recurring', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Budget } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Budget)); });
  const view = async (re: RegExp) => { await act(async () => { ([...el.querySelectorAll('.vtog button')].find((b) => re.test(b.textContent || '')) as HTMLElement).click(); }); };
  const names = [...el.querySelectorAll('.vtog button')].map((b) => b.textContent);
  expect(names.join(' | ')).not.toContain('By product category');
  expect(names.join(' | ')).toMatch(/By life area.*By payment recurring/);

  await view(/By life area/);
  const la = cards(el);
  expect(la.find(([g]) => /Study/.test(g))?.[1]).toEqual(['Notebook']);
  expect(el.textContent).toContain('Fitness'); // a sub-card for the sub-area

  await view(/By payment recurring/);
  const rc = cards(el).map(([g]) => g.replace(/^\S+\s/, ''));
  // in the order things repeat, not A–Z
  const periods = ['One-time', 'Daily', 'Weekly', 'Monthly', 'Quarterly', 'Yearly', 'Every 5 years'];
  expect(rc.slice(0, 7)).toEqual(periods.map((period) => `${period} (${money(period === 'Monthly' ? 100 : 0)})`));
  await act(async () => { root.unmount(); });
});

it('shows monthly amounts and linked spending, and opens the synced Budget item editor', async () => {
  const { Budget } = await import('@/components/pages/finance');
  const { cm, moneyFine } = await import('@/lib/util');
  const notebook = rows.bud[0];
  const month = cm();
  rows.exp = [
    { id: 1, date: `${month}-01`, bud: notebook.id, amt: 30, share: 'Personal' },
    { id: 2, date: '2025-01-01', bud: notebook.id, amt: 80, share: 'Personal' },
  ];
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  try {
    await act(async () => root.render(h(Budget)));
    const tab = Array.from(el.querySelectorAll('button')).find((button) => button.textContent?.includes('Monthly budget sheet'))!;
    await act(async () => tab.click());
    const notebookRow = () => Array.from(el.querySelectorAll('[aria-label="Monthly budget sheet"] tbody tr')).find((row) => row.textContent?.includes('Notebook'))!;
    const amounts = () => Array.from(notebookRow().querySelectorAll('td')).slice(1).map((cell) => cell.textContent);
    expect(amounts()).toEqual([100, 30, 70].map((value) => moneyFine(value)));
    const monthField = el.querySelector<HTMLInputElement>('[aria-label="Budget month"]')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(monthField, '2025-01');
      monthField.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(amounts()).toEqual([100, 80, 20].map((value) => moneyFine(value)));
    await act(async () => notebookRow().querySelector('button')!.click());
    expect(document.querySelector<HTMLInputElement>('.modal input[name="name"]')?.value).toBe('Notebook');
  } finally {
    await act(async () => root.unmount());
    delete rows.exp;
    el.remove();
    history.replaceState(null, '', '/');
  }
});
