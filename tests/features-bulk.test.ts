// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  biz: [{ id: 1, name: 'Acme' }], wk: [{ id: 5, role: 'Developer', org: 'Globex' }],
  feat: [{ id: 11, title: 'Dark mode', status: 'Idea', side: 'Professional' }, { id: 12, title: 'SSO login', status: 'Idea', side: 'Professional' }],
};
const patch = vi.fn();
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('✏️ Features: ticked features are bulk edited (status, business or job…)', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { BulkSet } = await import('@/components/BulkSet');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(BulkSet, { k: 'feat', rows: data.feat })); });
  const pick = el.querySelector('select') as HTMLSelectElement;
  expect([...pick.options].map((o) => o.value)).toEqual(expect.arrayContaining(['status', 'biz', 'prio']));
  const src = (await import('fs')).readFileSync('components/pages/lists.tsx', 'utf8');
  expect(src).toMatch(/k="feat"[^\n]*bulkMore=\{\(ticked\) => <BulkSet k="feat"/);
});
