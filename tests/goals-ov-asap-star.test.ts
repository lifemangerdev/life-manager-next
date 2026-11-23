// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  bud: [
    { id: 2, name: 'Milk', important: true, urgent: true, stock: false, due: today() },
    { id: 4, name: 'Ink', important: true, urgent: true, stock: false, due: '2020-01-01' },
  ],
  todo: [{ id: 9, text: 'Call mom', due: today(), status: 'Not started' }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey(k: string, v: any) { store.S[k] = v; }, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('⭐ a Buy ASAP item in 📅 Today / ⚠️ Overdue can take that section’s one star', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  const { GoalsOverview, TODAY_STAR_KEY, OVERDUE_STAR_KEY } = await import('@/components/pages/goals');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  const draw = async () => { await act(async () => { root.render(h(GoalsOverview, { open() {}, key: Math.random() })); }); };
  await draw();
  await act(async () => { (el.querySelector('[aria-label="Star Buy Milk"]') as HTMLButtonElement).click(); });
  expect(store.S[TODAY_STAR_KEY]).toEqual({ date: today(), key: 'b:2' });
  await act(async () => { (el.querySelector('[aria-label="Star Buy Ink"]') as HTMLButtonElement).click(); });
  expect(store.S[OVERDUE_STAR_KEY]['*']).toBe('b:4');
  // still one per section: starring a task in Today moves Today's star
  await draw();
  await act(async () => { (el.querySelector('[aria-label="Star Call mom"]') as HTMLButtonElement).click(); });
  expect(store.S[TODAY_STAR_KEY].key).toBe('t:9');
});
