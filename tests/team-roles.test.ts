// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  biz: [{ id: 7, name: 'Owala’s Kitchen' }],
  con: [
    { id: 1, name: 'Asha', biz: ['7'], bizRel: 'Team', desig: 'Chef' },
    { id: 2, name: 'Bala', biz: ['7'], bizRel: 'Team', desig: 'Chef', star: true },
    { id: 3, name: 'Chitra', biz: ['7'], bizRel: 'Team', desig: 'Manager' },
    { id: 4, name: 'Dev', biz: ['7'], bizRel: 'Team' },
    { id: 5, name: 'Client', biz: ['7'], isCust: true, desig: 'Chef' },
  ],
};
const patch = vi.fn();
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'work' }));

it('the Team tab opens by role, starred first, and stars from there', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  const { Contacts } = await import('@/components/pages/people');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Contacts)); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Owala/.test(b.textContent || '')) as HTMLElement).click(); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /👥 Team/.test(b.textContent || '')) as HTMLElement).click(); });
  const groups = [...el.querySelectorAll('.role-c')].map((g) => [g.querySelector('h4')!.textContent, [...g.querySelectorAll('.role-n')].map((n) => n.lastElementChild!.textContent)]);
  expect(groups).toEqual([['💼 Chef 2 · ⭐ 1', ['Bala', 'Asha']], ['💼 Manager 1', ['Chitra']], ['No designation 1', ['Dev']]]);
  patch.mockClear();
  await act(async () => { (el.querySelector('[aria-label="Star Asha"]') as HTMLElement).click(); });
  const starred = patch.mock.calls.filter((c) => 'star' in (c[2] || {}));
  expect(starred.map((c) => [c[0], c[1], c[2].star])).toEqual([['con', 1, true]]);
  await act(async () => { root.unmount(); });
});
