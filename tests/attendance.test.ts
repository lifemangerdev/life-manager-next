// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  biz: [{ id: 7, name: 'Owala’s Kitchen' }],
  con: [
    { id: 1, name: 'Asha', biz: ['7'], prel: ['Professional › 👥 Team'] },
    { id: 2, name: 'Ravi', biz: ['7'], bizRel: 'Team' },
    { id: 3, name: 'Client Co', biz: ['7'], isCust: true },
    { id: 4, name: 'Left', biz: ['7'], bizRel: 'Team', arch: true },
    { id: 5, name: 'Mum' },
  ],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, replaceAll() {}, vault: 'off' };
store.setKey = vi.fn((k: string, v: any) => { store.S = { ...store.S, [k]: v }; });
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'work' }));

it('tallies a month: half days count half, of the days marked', async () => {
  const { attendTally } = await import('@/components/pages/people');
  const days = { '2026-11-01': { 1: 'P' }, '2026-11-02': { 1: 'H' }, '2026-11-03': { 1: 'A' }, '2026-11-04': { 1: 'L' }, '2026-10-30': { 1: 'A' } };
  expect(attendTally(days as any, '2026-11', '1')).toEqual({ P: 1, H: 1, A: 1, L: 1, marked: 4, pct: 38 });
  expect(attendTally(days as any, '2026-11', '2').pct).toBeNull();
});

it('a business’s Attendance tab lists its active team, and marks each day', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Attendance, ATTEND_KEY } = await import('@/components/pages/people');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  const draw = async () => { await act(async () => { root.render(h(Attendance, { biz: '7' })); }); };
  await draw();
  const names = [...el.querySelectorAll('.att-row b')].map((b) => b.textContent);
  expect(names).toEqual(['Asha', 'Ravi']);
  const btn = (who: string, label: RegExp) => [...el.querySelectorAll(`[aria-label^="${who} on"] button`)].find((b) => label.test(b.textContent || '')) as HTMLElement;
  await act(async () => { btn('Asha', /Absent/).click(); });
  await draw();
  expect(store.S[ATTEND_KEY]).toEqual({ 7: { [today()]: { 1: 'A' } } });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Everyone else present/.test(b.textContent || '')) as HTMLElement).click(); });
  await draw();
  expect(store.S[ATTEND_KEY]['7'][today()]).toEqual({ 1: 'A', 2: 'P' });
  // the same mark again clears it
  await act(async () => { btn('Ravi', /Present/).click(); });
  await draw();
  expect(store.S[ATTEND_KEY]['7'][today()]).toEqual({ 1: 'A' });
  expect(el.querySelector('table')!.textContent).toContain('0%');
  await act(async () => { root.unmount(); });
});

it('shows as a tab in each business’s contacts', async () => {
  const { Contacts } = await import('@/components/pages/people');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Contacts)); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Owala/.test(b.textContent || '')) as HTMLElement).click(); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Team/.test(b.textContent || '')) as HTMLElement).click(); });
  expect([...el.querySelectorAll('button')].some((b) => /Attendance/.test(b.textContent || ''))).toBe(true);
  await act(async () => { root.unmount(); });
});
