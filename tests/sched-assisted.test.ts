// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  schi: [{ id: 1, title: 'Wake up', from: '05:00', to: '05:30', rec: 'Daily' }, { id: 4, title: 'Cook lunch', from: '12:00', to: '13:00', rec: 'Daily' }],
  scho: [{ id: 2, title: 'Late breakfast', from: '10:30', to: '11:00', rec: 'Daily' }],
  scha: [{ id: 3, title: 'Deep work', from: '12:00', to: '14:00', rec: 'Daily' }],
};
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add: vi.fn(), del() {}, patch() {}, setKey(k: string, v: any) { store.S[k] = v; }, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
const click = async (el: Element, re: RegExp) => { await act(async () => { ([...el.querySelectorAll('.sched-which button')].find((b) => re.test(b.textContent || '')) as HTMLButtonElement).click(); }); };

it('✨ Ideal schedule (assisted): its own tab and list, after night owl', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-sched-day', 'assist'); localStorage.setItem('lifemgr-schi-mode', 'list');
  const { ScheduleIdeal, activeSched } = await import('@/components/pages/planner');
  const { C } = await import('@/lib/config');
  expect(C.scha.f.map((f) => f.n)).toEqual(C.scho.f.map((f) => f.n));
  expect(activeSched({ schedOn: 'assist' })).toBe('scha');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal)); });
  const tabs = [...el.querySelectorAll('.sched-which button')].map((b) => b.textContent);
  expect(tabs.slice(0, 4)).toEqual(['🗺️ Overview', '✨ Ideal schedule (all)', '✨ Ideal schedule (early morning) (assisted)', '✨ Ideal schedule (early morning) (self-dependent)']);
  expect(tabs).not.toContain('✨ Ideal schedule (early morning)');
  expect(tabs).not.toContain('🦉 Ideal schedule (night owl)');
  expect(el.querySelector('.sched-which button[aria-selected=true]')?.textContent).toBe('✨ Ideal schedule (early morning) (assisted)');
  expect(el.textContent).toContain('Deep work');
  expect(el.textContent).not.toContain('Late breakfast');
  expect(el.textContent).toContain('someone helps you');
  // 📋 copy from early morning, into assisted
  const copy = [...el.querySelectorAll('button')].find((b) => /Copy from early morning/.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { copy.click(); });
  await act(async () => { ([...document.querySelectorAll('.modal-act button')].find((b) => /Copy \d/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(store.add).toHaveBeenCalledWith('scha', expect.objectContaining({ title: 'Wake up' }));
  // ✨ (all): a column group for assisted too
  await click(el, /\(all\)/);
  expect([...el.querySelectorAll('table.ideal-both thead th')].map((t) => t.textContent)).toEqual(expect.arrayContaining(['🌅 Early morning', '🦉 Night owl', '✨ Assisted']));
  expect(el.querySelector('input[aria-label="Deep work: assisted start"]')).toBeTruthy();
  // ⚙️ Settings: assisted can be the one that's on
  await click(el, /Settings/);
  await act(async () => { (el.querySelector('input[name=sched-on][value=assist]') as HTMLInputElement).click(); });
  expect(store.S.prof.schedOn).toBe('assist');
});
