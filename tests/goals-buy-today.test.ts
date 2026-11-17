// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { bud: [{ id: 5, name: 'Printer ink', important: true, urgent: true, stock: false, due: today(), share: 'Personal' }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🏔️ Vision and Goals › All: 📅 Today first; a scheduled Buy ASAP item reads “Buy …”; ＋ Add', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { GoalsOverview } = await import('@/components/pages/goals');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(GoalsOverview, { open() {} })); });
  const secs = [...el.querySelectorAll('section.ov-sec')].map((s) => s.getAttribute('aria-label'));
  expect(secs.slice(0, 2)).toEqual(['Today', 'Overdue']);
  expect(el.querySelector('[aria-label="Today"]')!.textContent).toContain('Buy Printer ink');
  expect([...el.querySelectorAll('.ov-add button')].map((b) => b.textContent)).toContain('＋ Add');
});

it('⚡ Buy ASAP items stay out of the ✅ Todo section (still in Today and their own section)', async () => {
  const { GoalsOverview } = await import('@/components/pages/goals');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(GoalsOverview, { open() {} })); });
  const todo = [...el.querySelectorAll('section.ov-sec')].find((s) => /✅ Todo/.test(s.querySelector('h3')?.textContent || ''))!;
  expect(todo.textContent).not.toContain('Printer ink');
  expect(todo.querySelector('h3')!.textContent).toContain('(0)');
  expect(el.querySelector('[aria-label="Today"]')!.textContent).toContain('Buy Printer ink');
});
