// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  schi: [
    { id: 1, title: 'Wake up', from: '05:00', to: '05:30', rec: 'Daily', done: true, sub: [{ t: 'Water', d: true }] },
    { id: 2, title: 'Gym', from: '06:00', to: '07:00', rec: 'Daily' },
  ],
  scho: [{ id: 9, title: 'Gym', from: '18:00', to: '19:00', rec: 'Daily' }],
};
const added: any[] = [];
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add: (k: string, r: any) => added.push([k, r]), del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('📋 night owl copies activities from early morning (those it has already left unticked), unticked', async () => {
  const { CopyToOwl } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(CopyToOwl)); });
  await act(async () => { (el.querySelector('button.owl-copy') as HTMLButtonElement).click(); });
  const box = (n: string) => document.querySelector(`input[aria-label="${n}"]`) as HTMLInputElement;
  expect(box('Wake up').checked).toBe(true);
  expect(box('Gym').checked).toBe(false); // already in night owl
  await act(async () => { ([...document.querySelectorAll('button')].find((b) => /^📋 Copy 1 activity$/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(added.length).toBe(1);
  const [k, r] = added[0];
  expect(k).toBe('scho');
  expect(r).toMatchObject({ title: 'Wake up', from: '05:00', to: '05:30', rec: 'Daily' });
  expect(r.id).not.toBe(1); expect(r.done).toBeUndefined();
  expect(r.sub[0].d).toBeFalsy();
});
