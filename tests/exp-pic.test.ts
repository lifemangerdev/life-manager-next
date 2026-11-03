// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  bud: [{ id: 1, name: 'Jute bag', photo: { id: 'p1', name: 'bag.jpg', type: 'image/jpeg' } }],
  exp: [{ id: 1, date: today(), desc: 'Jute bag', bud: 1, amt: 200, share: 'Personal' }, { id: 2, date: today(), desc: 'Tea', amt: 20, share: 'Personal' }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store, attDB: { get: async () => ({ id: 'p1', data: 'data:image/png;base64,iVBORw0KGgo=' }) } }));

it('an expense taken from a budget item shows the item’s photo by its name, in every view', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  (window as any).IntersectionObserver = class { constructor(cb: any) { (this as any).cb = cb; } observe(el: any) { (this as any).cb([{ isIntersecting: true, target: el }]); } disconnect() {} unobserve() {} };
  localStorage.clear();
  const { Expenses } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Expenses)); });
  for (const v of ['Table', 'Gallery', 'List']) {
    const b = [...el.querySelectorAll('.vtog button')].find((x) => x.textContent!.includes(v)) as HTMLElement;
    await act(async () => { b.click(); await new Promise((r) => setTimeout(r, 30)); });
    const pics = el.querySelectorAll('img.tpic, img.line-pic, img.cph, .tpic, .line-pic, .cph');
    expect(pics.length, v).toBeGreaterThanOrEqual(1);
  }
  await act(async () => { root.unmount(); });
});
