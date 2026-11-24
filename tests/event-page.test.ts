// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C, EV_STATUS } from '@/lib/config';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const T = today();
const data: Record<string, any[]> = { ev: [{ id: 1, title: 'Dentist', date: T, time: '10:00', notes: 'Bring the X-ray' }, { id: 2, title: 'Gym class', date: T, status: 'Missed' }] };
const patch = vi.fn((k: string, id: any, ch: any) => Object.assign(data[k].find((x) => x.id === id), ch));
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🔖 an event has a status: Scheduled, Done or Missed', () => {
  expect(EV_STATUS).toEqual(['Scheduled', 'Done', 'Missed']);
  expect(C.ev.f.find((x) => x.n === 'status')!.o).toEqual(EV_STATUS);
});

it('📌 clicking an event in the calendar opens its page; one tap sets its status', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Calendar: CalendarView, calItems } = await import('@/components/pages/planner') as any;
  expect(calItems(T, (k: string) => data[k] || []).map((x: any) => x.t)).toContain('📅 Gym class ❌');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(CalendarView)); });
  const chip = [...el.querySelectorAll('button.cchip-open')].find((b) => /Dentist/.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { chip.click(); });
  const page = document.querySelector('.ev-page') as HTMLElement;
  expect(page.textContent).toContain('Bring the X-ray');
  expect(page.querySelector('[aria-pressed="true"]')!.textContent).toContain('Scheduled');
  const done = [...page.querySelectorAll('button')].find((b) => /Done/.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { done.click(); });
  expect(patch).toHaveBeenCalledWith('ev', 1, { status: 'Done' });
});
