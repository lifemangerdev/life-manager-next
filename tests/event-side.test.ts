// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';
import { C } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let scope = 'work';
const t = today();
const data: Record<string, any[]> = {
  biz: [{ id: 7, name: 'Owala Kitchen' }], wk: [{ id: 3, company: 'Acme', role: 'Designer' }],
  ev: [{ id: 1, title: 'Supplier meeting', date: t, share: 'Work', biz: ['7'] }, { id: 2, title: 'Family dinner', date: t, share: 'Personal' }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => scope }));

it('📅 an event asks who it’s for (personal, or a business / job); each mode’s calendar shows its own', async () => {
  expect(C.ev.f[0]).toMatchObject({ n: 'share', o: ['Personal', 'Work'] });
  const biz = C.ev.f.find((f) => f.n === 'biz')!;
  expect((biz.refExtra as any)((k: string) => data[k] || [])).toEqual([['*', '🗂️ All businesses & jobs'], ['wk:3', '💼 Acme · Designer']]);
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Calendar } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Calendar)); });
  expect(el.textContent).toContain('Supplier meeting');
  expect(el.textContent).not.toContain('Family dinner');
  scope = 'life';
  await act(async () => { root.render(h(Calendar, { key: 'life' } as any)); });
  expect(el.textContent).toContain('Family dinner');
  expect(el.textContent).not.toContain('Supplier meeting');
});
