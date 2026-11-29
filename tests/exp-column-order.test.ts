// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { OTHER_EXPENSE_BANK } from '@/lib/bankflow';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { exp: [{ id: 1, desc: 'Milk', amt: 60, date: '2026-11-17', time: '08:30', share: 'Personal', bank: OTHER_EXPENSE_BANK, bankContact: 1 }, { id: 2, desc: 'Tea', amt: 25, date: '2026-11-17', share: 'Personal', bank: 2 }],
  bud: [{ id: 3, name: 'Milk' }], con: [{ id: 1, name: 'Ravi' }], bank: [{ id: 2, bank: 'Savings' }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('💸 the expenses table ends with Business area, Product category and Budget link', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-exp', 'table');
  const { Expenses } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Expenses)); });
  const heads = [...el.querySelector('table')!.querySelectorAll('thead th')].map((t) => (t.textContent || '').trim()).filter(Boolean);
  expect(heads).not.toEqual(expect.arrayContaining([expect.stringMatching(/For which equipment/)]));
  expect(heads.some((heading) => heading.includes('Need or want?'))).toBe(true);
  const bankColumn = heads.findIndex((heading) => heading.includes('Bank account'));
  expect(bankColumn).toBeGreaterThan(-1);
  expect(heads[bankColumn + 1]).toContain('Payment method');
  const rows = Array.from(el.querySelectorAll('table tbody tr'), (row) =>
    Array.from(row.querySelectorAll('td')).map((cell) => cell.textContent),
  );
  expect(rows.find((cells) => cells.includes('Milk'))).toContain('Other · 👤 Whose bank account? Ravi');
  expect(rows.find((cells) => cells.includes('Tea'))).toContain('Savings');
  expect(rows.find((cells) => cells.includes('Milk'))).toContain('Linked with budget');
  expect(rows.find((cells) => cells.includes('Tea'))).toContain('Not linked with budget');
  const fieldHeads = heads.filter((t) => !/^(Added|Edited)/.test(t));
  expect(fieldHeads.slice(-4)).toEqual([expect.stringMatching(/Time/), expect.stringMatching(/Business area/i), expect.stringMatching(/Product category/), expect.stringMatching(/Budget link/)]);
});
