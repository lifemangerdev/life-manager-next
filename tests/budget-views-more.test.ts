// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  bud: [
    { id: 1, name: 'Notebook', share: 'Personal', rec: 'Monthly', pcatg: ['Stationery'], area: 'Study', lim: 100 },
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

it('Budget has By product category, By life area and By payment recurring', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Budget } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Budget)); });
  const view = async (re: RegExp) => { await act(async () => { ([...el.querySelectorAll('.vtog button')].find((b) => re.test(b.textContent || '')) as HTMLElement).click(); }); };
  const names = [...el.querySelectorAll('.vtog button')].map((b) => b.textContent);
  expect(names.join(' | ')).toMatch(/By product category.*By life area.*By payment recurring/);

  await view(/By product category/);
  const pc = cards(el);
  expect(pc.find(([g]) => /Electronics/.test(g))?.[1]).toEqual(['Headphones']);
  expect(pc.find(([g]) => /Music/.test(g))?.[1]).toEqual(['Headphones']); // in each of its categories
  expect(pc.find(([g]) => /No product category/.test(g))?.[1]).toEqual(['Netflix']);

  await view(/By life area/);
  const la = cards(el);
  expect(la.find(([g]) => /Study/.test(g))?.[1]).toEqual(['Notebook']);
  expect(el.textContent).toContain('Fitness'); // a sub-card for the sub-area

  await view(/By payment recurring/);
  const rc = cards(el).map(([g]) => g.replace(/^\S+\s/, ''));
  // in the order things repeat, not A–Z
  expect(rc.slice(0, 7)).toEqual(['One-time', 'Daily', 'Weekly', 'Monthly', 'Quarterly', 'Yearly', 'Every 5 years']);
  await act(async () => { root.unmount(); });
});
