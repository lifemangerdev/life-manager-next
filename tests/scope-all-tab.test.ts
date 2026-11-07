// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  todo: [
    { id: 1, text: 'Buy milk', cat: 'Health', status: 'Not started' },
    { id: 2, text: 'Send invoice', cat: 'Work', status: 'Not started' },
  ],
  goal: [
    { id: 1, title: 'Run a marathon', share: 'Personal', status: 'Not started' },
    { id: 2, title: 'Double revenue', share: 'Work', status: 'Not started' },
  ],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'life' }));

const mount = async (C: any) => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(C)); });
  const click = async (re: RegExp, sel = 'button') => { await act(async () => { ([...el.querySelectorAll(sel)].find((b) => re.test(b.textContent || '')) as HTMLElement).click(); }); };
  return { el, click };
};

it('in Personal mode, Todo’s All (By time horizon) leaves work tasks out', async () => {
  const { Todo } = await import('@/components/pages/planner');
  const { el, click } = await mount(Todo);
  await click(/🗂️ All/);
  await click(/By time horizon/, '[aria-label="Todo view"] button');
  await click(/Gallery/, '[aria-label="View"] button');
  const text = [...el.querySelectorAll('.tcat')].map((x) => x.textContent).join(' ');
  expect(text).toContain('Buy milk');
  expect(text).not.toContain('Send invoice');
});

it('in Personal mode, Goals’ All (By time horizon) leaves work goals out', async () => {
  const { Goals } = await import('@/components/pages/goals');
  const { el, click } = await mount(Goals);
  await click(/🗂️ All/);
  await click(/By time horizon/, '[aria-label="Goals view"] button');
  const text = [...el.querySelectorAll('.goal-group')].map((x) => x.textContent).join(' ');
  expect(text).toContain('Run a marathon');
  expect(text).not.toContain('Double revenue');
});
