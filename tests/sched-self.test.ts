// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  schi: [{ id: 1, title: 'Wake up', from: '05:00', to: '05:30', rec: 'Daily' }, { id: 5, title: 'Read', from: '06:00', to: '06:30', rec: 'Daily' }],
  schs: [{ id: 3, title: 'Cook breakfast', from: '07:00', to: '07:45', rec: 'Daily', cat: 'Home' }],
};
const patch = vi.fn();
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add: vi.fn(), del() {}, patch, setKey(k: string, v: any) { store.S[k] = v; }, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('💪 Ideal schedule (early morning) (self-dependent): its own tab and list; Settings can turn it on', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-sched-day', 'self'); localStorage.setItem('lifemgr-schi-mode', 'list'); localStorage.setItem('lifemgr-view-schi', 'table');
  const { ScheduleIdeal, activeSched, IDEAL_NAME } = await import('@/components/pages/planner');
  const { C } = await import('@/lib/config');
  expect(C.schs.f.map((f) => f.n)).toEqual(C.scha.f.map((f) => f.n));
  expect(activeSched({ schedOn: 'self' })).toBe('schs');
  expect(IDEAL_NAME.scha).toBe('✨ Ideal schedule (early morning) (assisted)');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal)); });
  expect(el.querySelector('.sched-which button[aria-selected=true]')?.textContent).toBe('✨ Ideal schedule (early morning) (self-dependent)');
  expect(el.textContent).toContain('Cook breakfast');
  expect(el.textContent).not.toContain('Wake up');
  expect(el.textContent).toContain('do everything yourself');
  // ✏️ bulk edit: tick a row, then set a field on it
  const tick = el.querySelector('td.selcol input[type=checkbox], .selck') as HTMLInputElement;
  await act(async () => { tick.click(); });
  const sel = el.querySelector('select[aria-label="Field to set"]') as HTMLSelectElement;
  expect(sel).toBeTruthy();
  expect([...sel.options].map((o) => o.value)).toEqual(expect.arrayContaining(['from', 'to', 'cat']));
  await act(async () => { ([...el.querySelectorAll('.sched-which button')].find((b) => /Settings/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  await act(async () => { (el.querySelector('input[name=sched-on][value=self]') as HTMLInputElement).click(); });
  expect(store.S.prof.schedOn).toBe('self');
});
