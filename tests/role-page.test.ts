// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C, NAV } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  biz: [{ id: 7, name: 'Owala Kitchen' }],
  role: [{ id: 1, name: 'Head chef', share: 'Work', biz: ['7'], level: 'Senior', need: 2, does: 'Runs the kitchen' }],
  con: [{ id: 10, name: 'Raju', desig: ['Head chef'], side: 'Professional' }, { id: 11, name: 'Asha', desig: ['Cashier'] }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🧑‍💼 a role has a cover photo, asks Personal / Work / Both (then which business or job), and shows in Personal mode too', () => {
  // the same roles in every mode: no 👥 Related to; which business or job is optional
  expect(C.role.f.find((f) => f.n === 'share')).toBeUndefined();
  expect(C.role.noScope).toBe(true);
  expect(C.role.f.find((f) => f.n === 'biz')).toMatchObject({ many: true, opt: true, showWhen: undefined });
  expect(C.role.sections![0][1].slice(0, 3)).toEqual(['name', 'photo', 'biz']);
  expect(C.role.f.find((f) => f.n === 'photo')).toMatchObject({ t: 'file', img: true }); // 🖼️ cover photo
  expect(NAV.find((n) => n.k === 'lists')!.subs.find((s) => s.k === 'role')!.hideIn).toBeUndefined();
});

it('🧑‍💼 each role opens as a page with its people (the contacts with that designation)', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-role', 'table');
  const { Roles } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Roles)); });
  const name = [...el.querySelectorAll('td.tname, td')].find((t) => /Head chef/.test(t.textContent || '')) as HTMLElement;
  await act(async () => { (name.querySelector('button') as HTMLButtonElement | null)?.click() ?? name.click(); });
  const page = document.body.textContent || '';
  expect(page).toContain('👥 People');
  expect(page).toContain('Raju');
  expect(page).toContain('Runs the kitchen');
  expect(page).toContain('Owala Kitchen');
});
