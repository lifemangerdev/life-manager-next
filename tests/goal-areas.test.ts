// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  wcat: [{ id: 1, name: 'Sales', icon: '💰' }, { id: 2, name: 'Calls', parent: 1 }, { id: 3, name: 'Hiring' }, { id: 4, name: 'Empty' }],
  goal: [
    { id: 1, title: 'Double revenue', share: 'Work', wcat: 'Sales' },
    { id: 2, title: 'More calls', share: 'Work', wcat: 'Sales › Calls' },
    { id: 3, title: 'Hire two', share: 'Work', wcat: 'Hiring' },
    { id: 4, title: 'Tidy desk', share: 'Work' },
    { id: 5, title: 'Run a marathon', share: 'Personal' },
  ],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('Work goals split by business area (By area); an area with none is an empty group to drag goals into', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Goals } = await import('@/components/pages/goals');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Goals)); });
  const click = async (re: RegExp, sel = 'button') => { await act(async () => { ([...el.querySelectorAll(sel)].find((b) => re.test(b.textContent || '')) as HTMLElement).click(); }); };
  await click(/💼 Work/);
  await click(/By area/, '[aria-label="Goals view"] button');
  const heads = [...el.querySelectorAll('.goal-group-head h3')].map((x) => x.textContent || '');
  expect(heads.join('|')).toMatch(/Sales/);
  expect(heads.join('|')).toMatch(/Hiring/);
  const text = el.textContent || '';
  expect(text).toContain('More calls');
  expect(text).toContain('Hire two');
  expect(text).not.toContain('Run a marathon');
});
