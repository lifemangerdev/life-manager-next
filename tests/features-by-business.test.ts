// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  biz: [{ id: 1, name: 'Acme' }],
  wk: [{ id: 5, role: 'Developer', org: 'Globex' }],
  feat: [
    { id: 11, title: 'Dark mode', biz: ['1'], status: 'Idea', side: 'Professional' },
    { id: 12, title: 'SSO login', biz: ['wk:5'], status: 'Idea', side: 'Professional' },
    { id: 13, title: 'Loose idea', status: 'Idea', side: 'Professional' },
  ],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'work' }));

it('✨ Features: a tab for each business and job (All first), showing just its features', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { C } = await import('@/lib/config');
  const bizF = C.feat.f.find((x) => x.n === 'biz')!;
  expect((bizF.refExtra as (l: (k: string) => any[]) => [string, string][])((k: string) => data[k] || []).map(([v]) => v)).toContain('wk:5');
  const { Features } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Features)); });
  const tabs = [...el.querySelectorAll('.feat-owners button')];
  expect(tabs.map((b) => b.textContent)).toEqual(['🗂️ All (3)', '🏢 Acme (1)', expect.stringMatching(/^💼 .*\(1\)$/), '❔ No business / job (1)']);
  expect(el.textContent).toContain('Dark mode'); expect(el.textContent).toContain('SSO login');
  await act(async () => { (tabs[1] as HTMLButtonElement).click(); });
  expect(el.textContent).toContain('Dark mode'); expect(el.textContent).not.toContain('SSO login'); expect(el.textContent).not.toContain('Loose idea');
  await act(async () => { (el.querySelectorAll('.feat-owners button')[2] as HTMLButtonElement).click(); });
  expect(el.textContent).toContain('SSO login'); expect(el.textContent).not.toContain('Dark mode');
});
