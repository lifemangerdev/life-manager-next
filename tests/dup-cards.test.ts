// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  goal: [{ id: 1, title: 'Run a marathon', share: 'Personal', horizon: '1 hour', status: 'In progress' }],
  todo: [{ id: 2, text: 'Buy shoes', cat: 'Health', horizon: '1 hour', status: 'Not started' }],
  bud: [{ id: 3, name: 'Plain T-shirt', share: 'Personal', cat: 'Clothing' }],
};
const add = vi.fn((k: string, r: any) => rows[k].push(r));
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

const mount = async (C: any, props: any = {}) => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(C, props)); });
  const click = async (re: RegExp, sel = 'button') => { await act(async () => { ([...el.querySelectorAll(sel)].find((b) => re.test(b.textContent || '')) as HTMLElement).click(); }); };
  return { el, click };
};
const visible = (x: Element | null) => { for (let e = x as HTMLElement | null; e; e = e.parentElement) if (e.hidden) return false; return !!x; };

it('a goal card in a grouped gallery has ⧉ Duplicate, with the same pop-up as everywhere', async () => {
  localStorage.setItem('lifemgr-goal-level', 'goals');
  localStorage.setItem('lifemgr-goals-view', 'horizon');
  const { Goals } = await import('@/components/pages/goals');
  const { el, click } = await mount(Goals);
  await click(/Gallery/, '[aria-label="View"] button');
  const dup = el.querySelector('.goal-group-card button[title="Duplicate goal"]') as HTMLElement;
  expect(dup).toBeTruthy();
  await act(async () => { dup.click(); });
  const dialog = [...document.querySelectorAll('[role="alertdialog"]')].find((d) => /Duplicate/.test(d.textContent || ''))!;
  expect(visible(dialog)).toBe(true);
  await act(async () => { ([...dialog.querySelectorAll('button')].find((b) => /⧉ Duplicate/.test(b.textContent || '')) as HTMLElement).click(); await new Promise((r) => setTimeout(r, 20)); });
  expect(add.mock.calls.some(([k, r]) => k === 'goal' && /^Run a marathon/.test(r.title) && r.id !== 1)).toBe(true);
  localStorage.removeItem('lifemgr-goals-view');
});

it('a task card in a grouped gallery has ⧉ Duplicate too', async () => {
  await new Promise((r) => setTimeout(r, 50));
  const { Todo } = await import('@/components/pages/planner');
  const { el, click } = await mount(Todo);
  await click(/By time horizon/, '[aria-label="Todo view"] button');
  await click(/Gallery/, '[aria-label="View"] button');
  const dup = el.querySelector('.tcat-list button[title="Duplicate task"]') as HTMLElement;
  expect(dup).toBeTruthy();
  await act(async () => { dup.click(); });
  const dialog = [...document.querySelectorAll('[role="alertdialog"]')].filter((d) => /Duplicate/.test(d.textContent || '')).pop()!;
  expect(visible(dialog)).toBe(true);
  await act(async () => { ([...dialog.querySelectorAll('button')].find((b) => /⧉ Duplicate/.test(b.textContent || '')) as HTMLElement).click(); await new Promise((r) => setTimeout(r, 20)); });
  expect(add.mock.calls.some(([k, r]) => k === 'todo' && /^Buy shoes/.test(r.text) && r.id !== 2)).toBe(true);
});

it('a budget item’s 🎨 Variation button is easy to see, and Duplicate offers “Make a variation”', async () => {
  const { Crud } = await import('@/components/Crud');
  const { el } = await mount(Crud, { k: 'bud', empty: '', editable: true, duplicable: true, parentField: 'varOf', childLabel: 'variation', childIcon: '🎨' });
  expect([...el.querySelectorAll('button.subbtn-ic')].some((b) => b.textContent === '🎨 Variation')).toBe(true);
  await act(async () => { ([...el.querySelectorAll('button[title="Duplicate"]')][0] as HTMLElement).click(); });
  const dialog = [...document.querySelectorAll('[role="alertdialog"]')].filter((d) => /Duplicate/.test(d.textContent || '')).pop()!;
  expect(dialog.textContent).toContain('🎨 Make a variation');
});
