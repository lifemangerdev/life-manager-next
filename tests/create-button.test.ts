// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const added: any[] = [];
const store: any = { S: { prof: {}, me: {} }, list: () => [], add: (k: string, r: any) => added.push([k, r]), del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('＋ Create shows on every pick that can add a new one, searchable ones too (e.g. a co-working space’s founder, a sector)', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  let api: any;
  await act(async () => { createRoot(el).render(h(Crud as any, { k: 'cowork', empty: '', editable: true, controller: (a: any) => (api = a) })); });
  await act(async () => { api.add(); });
  for (const n of ['founder', 'salesMgr', 'sect']) {
    const wrap = document.querySelector(`form [data-f="${n}"]`) as HTMLElement;
    expect(wrap?.querySelector('.refadd-btn')?.textContent, n).toContain('Create');
  }
});
