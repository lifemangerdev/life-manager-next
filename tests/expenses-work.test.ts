// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let scope = 'work';
const rows: Record<string, any[]> = {
  biz: [{ id: 7, name: 'Owala’s Kitchen' }],
  exp: [{ id: 1, date: today(), time: '10:00', desc: 'Gas', amt: 900, share: 'Work', biz: ['7'], acct: 'Operating expense' }, { id: 2, date: today(), desc: 'Dinner', amt: 600, share: 'Group', with: ['A'], split: 'Equal' }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => scope }));

const heads = async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  const { Expenses } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Expenses)); });
  const tbl = [...el.querySelectorAll('.vtog button')].find((b) => /Table/.test(b.textContent || '')) as HTMLElement | undefined;
  if (tbl) await act(async () => { tbl.click(); });
  const out = [...el.querySelectorAll('thead th')].map((t) => t.textContent || '').join('|');
  await act(async () => { root.unmount(); });
  return out;
};

it('in Work, the expenses table leaves out Related to, Group split, Time and Accounting head', async () => {
  const work = await heads();
  for (const x of ['Related to', 'Group split', 'Split with', 'Accounting head']) expect(work).not.toContain(x);
  expect(work).not.toMatch(/(^|\\|)🕒? ?Time(\\||$)/);
  expect(work).toMatch(/total amount/i);
  scope = 'life';
  const life = await heads();
  expect(life).toContain('Related to');
  expect(life).toContain('Group split');
});
