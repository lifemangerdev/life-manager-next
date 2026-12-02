// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C, EV_STATUS } from '@/lib/config';
import { daysAgo, today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const T = today();
const data: Record<string, any[]> = { ev: [{ id: 1, title: 'Dentist', date: T, time: '10:00', notes: 'Bring the X-ray' }, { id: 2, title: 'Gym class', date: T, status: 'Missed' }] };
const patch = vi.fn((k: string, id: any, ch: any) => Object.assign(data[k].find((x) => x.id === id), ch));
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add(k: string, row: any) { data[k].push(row); }, del() {}, patch, setKey() {}, replaceAll() {}, vault: 'off' };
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

it('adds an all-day repeating festival and tracks each occurrence separately', async () => {
  const { Calendar, calItems } = await import('@/components/pages/planner');
  const { setFieldValue } = await import('@/components/Crud');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const list = (k: string) => data[k] || [];
  const title = 'Family Festival';
  const start = daysAgo(7);
  try {
    await act(async () => root.render(h(Calendar)));
    await act(async () => host.querySelector<HTMLButtonElement>('.cn .addbtn')!.click());
    const form = host.querySelector<HTMLFormElement>('.modal form')!;
    await act(async () => {
      setFieldValue(form.querySelector<HTMLInputElement>('[name="title"]')!, title);
      setFieldValue(form.querySelector<HTMLInputElement>('[name="date"]')!, start);
      form.querySelector<HTMLSelectElement>('[name="kind"]')!.value = 'Festival';
      form.querySelector<HTMLSelectElement>('[name="rec"]')!.value = 'Weekly';
    });
    await act(async () => form.requestSubmit());
    const event = data.ev.find((item) => item.title === title);
    expect(event).toMatchObject({ date: start, kind: 'Festival', rec: 'Weekly', time: '' });
    expect(calItems(daysAgo(14), list).some((item) => item.id === event.id)).toBe(false);
    expect(calItems(daysAgo(1), list).some((item) => item.id === event.id)).toBe(false);
    expect(calItems(T, list)).toContainEqual(expect.objectContaining({ k: 'fest', t: '🎊 Family Festival' }));

    await act(async () => root.render(h(Calendar)));
    const chip = [...host.querySelectorAll<HTMLButtonElement>('button.cchip-open')]
      .reverse().find((item) => item.textContent?.includes(title))!;
    await act(async () => chip.click());
    const page = host.querySelector('.ev-page')!;
    const done = [...page.querySelectorAll('button')].find((item) => item.textContent?.includes('Done'))!;
    await act(async () => done.click());
    expect(event.occurrenceStatus).toEqual({ [T]: 'Done' });
    expect(calItems(T, list).find((item) => item.id === event.id)?.t).toContain('✅');
    expect(calItems(start, list).find((item) => item.id === event.id)?.t).toBe('🎊 Family Festival');
  } finally {
    data.ev = data.ev.filter((item) => item.title !== title);
    await act(async () => root.unmount());
    host.remove();
  }
});
