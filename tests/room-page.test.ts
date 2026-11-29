// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  plc: [{ id: 1, title: 'Home', items: ['bud:4'] }],
  room: [{ id: 2, name: 'Kitchen', plc: 1, floor: 'Ground' }],
  bud: [{ id: 3, name: 'Fridge', room: '2', cur: 30000 }, { id: 4, name: 'Car', cur: 9, plc: '1' }],
  exp: [{ id: 5, desc: 'Gas refill', amt: 900, room: '2', date: '2026-11-01' }, { id: 6, desc: 'Fridge repair', amt: 1500, bud: 3, date: '2026-11-02' }, { id: 7, desc: 'Petrol', amt: 100, date: '2026-11-02' }],
  sch: [{ id: 8, title: 'Cook dinner', room: '2', from: '19:00', to: '20:00' }],
};
const patch = vi.fn();
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🛏️ Rooms: no Type asked; budget, expenses, activities… can be linked to a room', () => {
  expect(C.room.f.find((f) => f.n === 'rtype')?.hide).toBe(true);
  for (const k of ['bud', 'exp', 'sch', 'schi', 'hab', 'todo', 'tt']) expect(C[k].f.some((f) => f.n === 'room' && f.ref === 'room')).toBe(true);
});

it('🛏️ a room’s page shows its items / budget, expenses (its own and its items’) and activities', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { RoomPage } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(RoomPage, { id: 2, onClose() {} })); });
  const t = document.body.textContent || '';
  expect(t).toContain('Kitchen');
  expect(t).toContain('Items / budget (1)');
  expect(t).toContain('Expenses (2)');
  expect(t).toContain('Fridge repair');
  expect(t).not.toContain('Petrol');
  expect(t).toContain('Cook dinner');
  const link = Array.from(el.querySelectorAll('button')).find((button) => button.textContent?.includes('Link existing budget items'))!;
  await act(async () => link.click());
  const picker = document.querySelector('.modal[role="dialog"]')!;
  const car = Array.from(picker.querySelectorAll('label')).find((label) => label.textContent?.includes('Car'))!;
  expect(car.textContent).toContain('Move from Home');
  await act(async () => car.querySelector('input')!.click());
  const save = Array.from(picker.querySelectorAll('button')).find((button) => button.textContent === 'Link selected items')!;
  await act(async () => save.click());
  expect(patch).toHaveBeenCalledWith('bud', 4, expect.objectContaining({ plc: 'room:2', room: '' }));
  expect(patch).toHaveBeenCalledWith('plc', 1, { items: [] });
});

it('🗺️ Places › Overview: a card for each kind of place', async () => {
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); });
  await act(async () => { ([...el.querySelectorAll('[role=tab]')].find((b) => b.textContent === '🗺️ Overview') as HTMLButtonElement).click(); });
  expect(el.textContent).toContain('Places saved');
  expect(el.textContent).toContain('Office buildings');
  await act(async () => { ([...el.querySelectorAll('button.hc')].find((b) => /Rooms/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(([...el.querySelectorAll('[role=tab]')].find((b) => b.getAttribute('aria-selected') === 'true'))?.textContent).toContain('Rooms');
});

it('📍 one Place pick, with rooms in it: no separate Room question', async () => {
  const { placeTitle } = await import('@/lib/config');
  const l = (k: string) => data[k] || [];
  for (const k of ['bud', 'exp', 'sch', 'schi', 'hab', 'todo', 'tt']) {
    expect(C[k].f.find((f) => f.n === 'room')?.hide, k).toBe(true);
    const plc = C[k].f.find((f) => f.n === 'plc')!;
    expect((plc.refExtra as any)(l), k).toEqual([['room:2', '🛏️ Kitchen · Home']]);
  }
  expect(placeTitle(l, 'room:2')).toBe('🛏️ Kitchen · Home');
  expect(placeTitle(l, 1)).toBe('Home');
});
