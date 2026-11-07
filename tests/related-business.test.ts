// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  biz: [{ id: 1, name: "Owala's Kitchen" }, { id: 2, name: 'Wayvane' }],
  goal: [{ id: 10, title: 'Open a second outlet', share: 'Work', biz: ['1'], status: 'Not started' }, { id: 11, title: 'Launch the app', share: 'Work', biz: ['2'], status: 'Not started' }],
  todo: [{ id: 20, text: 'Order ovens', cat: 'Work', work: 'biz:1', status: 'Not started' }, { id: 21, text: 'Fix login bug', cat: 'Work', work: 'biz:2', status: 'Not started' }],
};
const patch = vi.fn();
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'work' }));

const mount = async (C: any) => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(C)); });
  const click = async (re: RegExp, sel = 'button') => { await act(async () => { ([...el.querySelectorAll(sel)].find((b) => re.test(b.textContent || '')) as HTMLElement).click(); }); };
  return { el, click };
};

it('Goals in Work mode: By related to which business/job has a group per business', async () => {
  localStorage.setItem('lifemgr-goal-level', 'goals');
  const { Goals } = await import('@/components/pages/goals');
  const { el, click } = await mount(Goals);
  await click(/By related to which business\/job/, '[aria-label="Goals view"] button');
  const group = (t: string) => [...el.querySelectorAll('.goal-group')].find((g) => (g.querySelector('h3')?.textContent || '').includes(t));
  expect(group("Owala's Kitchen")?.textContent).toContain('Open a second outlet');
  expect(group('Wayvane')?.textContent).toContain('Launch the app');
  expect([...el.querySelectorAll('[aria-label="Goals view"] button')].map((b) => b.textContent).join('|')).not.toMatch(/Which job or business/);
});

it('Todo in Work mode: the same, a card per business', async () => {
  await new Promise((r) => setTimeout(r, 50));
  const { Todo } = await import('@/components/pages/planner');
  const { el, click } = await mount(Todo);
  await click(/By related to which business\/job/, '[aria-label="Todo view"] button');
  await click(/Gallery/, '[aria-label="View"] button');
  const card = (t: string) => [...el.querySelectorAll('.tcat')].find((c) => (c.querySelector('.tcat-h b')?.textContent || '').includes(t));
  expect(card("Owala's Kitchen")?.textContent).toContain('Order ovens');
  expect(card('Wayvane')?.textContent).toContain('Fix login bug');
});

it('Goals in Work mode, By area: goals with no business area have their own group', async () => {
  await new Promise((r) => setTimeout(r, 50));
  rows.goal.push({ id: 12, title: 'Hire a chef', share: 'Work', status: 'Not started' });
  localStorage.setItem('lifemgr-goal-level', 'goals');
  const { Goals } = await import('@/components/pages/goals');
  const { el, click } = await mount(Goals);
  await click(/By area/, '[aria-label="Goals view"] button');
  const group = [...el.querySelectorAll('.goal-group')].find((g) => (g.querySelector('h3')?.textContent || '').includes('No business area'));
  expect(group?.textContent).toContain('Hire a chef');
});
