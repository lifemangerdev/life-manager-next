// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  schi: [{ id: 1, title: 'Wake up', from: '05:00', to: '05:30', rec: 'Daily', notes: 'Early note', moreInfo: 'Drink water first' }],
  scho: [{ id: 2, title: 'Wake up', from: '10:00', to: '10:30', rec: 'Daily', notes: 'Early note', moreInfo: 'No alarm, take it slow' }],
};
const patches: any[] = [], added: any[] = [];
const store: any = {
  S: { prof: {} }, list: (k: string) => data[k] || [], add: (k: string, r: any) => { added.push([k, r]); (data[k] ||= []).push({ ...r, id: r.id ?? Date.now() }); },
  del() {}, patch: (k: string, id: number, c: any) => { patches.push([k, id, c]); Object.assign((data[k] || []).find((r) => r.id === id) || {}, c); },
  setKey() {}, replaceAll() {}, vault: 'off',
};
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

const typeIn = async (i: HTMLTextAreaElement, v: string) => {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(i, v);
    i.dispatchEvent(new Event('input', { bubbles: true }));
    i.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
  });
};

it('ℹ️ More info is a field on every schedule activity, asked in the form and kept per schedule', async () => {
  const { C } = await import('@/lib/config');
  for (const k of ['sch', 'schi', 'scho', 'scha', 'schs', 'schos', 'schsn', 'scht']) {
    expect(C[k].f.find((f) => f.n === 'moreInfo'), k).toMatchObject({ l: 'More info', t: 'text', opt: true, para: true, noShow: true });
    expect(C[k].sections!.flatMap(([, ns]) => ns), k).toContain('moreInfo');
  }
});

it('✨ Ideal schedule (all): sets a different ℹ️ More info for each schedule tab', async () => {
  const { IdealBothTimes } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(IdealBothTimes)); });
  expect([...el.querySelectorAll('thead tr:first-child th')].map((t) => t.textContent)).toEqual(['Activity', '🌅 Early morning', '🦉 Night owl', '✨ Assisted', '💪 Self-dependent', '🦉 Night owl (self-dependent)', '🌙 Night shift (self-dependent)', '⏱️ Temporary']);
  expect([...el.querySelectorAll('thead tr:first-child th')].map((t) => t.getAttribute('colspan'))).toEqual([null, '5', '5', '5', '5', '5', '5', '5']);
  const info = (l: string) => el.querySelector(`textarea[aria-label="${l}"]`) as HTMLTextAreaElement;
  expect(info('Wake up: early-morning more info').value).toBe('Drink water first');
  expect(info('Wake up: night-owl more info').value).toBe('No alarm, take it slow');
  await typeIn(info('Wake up: night-owl more info'), 'Stretch before getting up');
  expect(patches.at(-1)).toEqual(['scho', 2, { moreInfo: 'Stretch before getting up', edited: expect.any(String) }]);
  expect(data.schi[0].moreInfo).toBe('Drink water first');
  // writing More info where this activity isn't in that schedule yet adds it there
  expect(info('Wake up: temporary more info').value).toBe('');
  await typeIn(info('Wake up: temporary more info'), 'Only for the next few days');
  expect(added.at(-1)?.[0]).toBe('scht');
  expect(added.at(-1)?.[1]).toMatchObject({ title: 'Wake up', moreInfo: 'Only for the next few days' });
  await act(async () => { root.unmount(); });
});

it('📋 Schedule list view shows More info below Notes, with each schedule keeping its own', async () => {
  const { Crud } = await import('@/components/Crud');
  data.scho[0].moreInfo = 'No alarm, take it slow';
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  localStorage.setItem('lifemgr-view-schi', 'list');
  localStorage.setItem('lifemgr-view-scho', 'list');
  await act(async () => { root.render(h(Crud, { k: 'schi' })); });
  const lines = () => [...el.querySelectorAll('.line-n')].map((x) => x.textContent?.trim());
  expect(lines()).toEqual(['Early note', 'ℹ️ More info: Drink water first']);
  await act(async () => { root.unmount(); });
  const root2 = createRoot(el);
  await act(async () => { root2.render(h(Crud, { k: 'scho' })); });
  expect(lines()).toEqual(['Early note', 'ℹ️ More info: No alarm, take it slow']);
  await act(async () => { root2.unmount(); });
});
