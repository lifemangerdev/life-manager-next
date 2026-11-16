// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let scope = 'work';
const data: Record<string, any[]> = {
  biz: [{ id: 7, name: 'Owala Kitchen' }], wk: [{ id: 3, company: 'Acme', role: 'Designer' }],
  note: [{ id: 1, title: 'Menu ideas', share: 'Work', biz: ['7'], html: '' }, { id: 2, title: 'Design brief', share: 'Work', biz: ['wk:3'], html: '' }, { id: 3, title: 'Groceries', share: 'Personal', html: '' }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => scope }));

it('📝 Notes in 💼 Work mode: a tab for each business and job, with just its notes', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Notes } = await import('@/components/pages/notes');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Notes)); });
  const tabs = [...el.querySelectorAll('.sub button')].map((b) => b.textContent);
  expect(tabs).toEqual(expect.arrayContaining(['🏢 Owala Kitchen', '🏢 Acme · Designer']));
  expect(tabs).not.toContain('👤 Personal');
  await act(async () => { ([...el.querySelectorAll('.sub button')].find((b) => b.textContent === '🏢 Owala Kitchen') as HTMLButtonElement).click(); });
  expect(el.textContent).toContain('Menu ideas');
  expect(el.textContent).not.toContain('Design brief');
  expect(el.textContent).not.toContain('Groceries');
});
