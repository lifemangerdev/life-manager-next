// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const store: any = { S: { prof: {} }, list: () => [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('☀️ Today can follow the gym or the bodyweight version of the day', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { todayName, today } = await import('@/lib/util');
  const d = todayName();
  const rows: Record<string, any[]> = { wp: [
    { id: 1, day: d, ex: 'Bench press', mus: 'Chest', via: 'Equipment' },
    { id: 2, day: d, ex: 'Push-up', mus: 'Chest', via: 'Bodyweight' },
    { id: 3, day: d, ex: 'Plank', mus: 'Chest' },
  ] };
  store.list = (k: string) => rows[k] || [];
  store.S = { prof: {}, wpDays: { [d]: ['Chest'] }, wpVia: { date: today(), via: 'Bodyweight' } };
  const { Workout } = await import('@/components/pages/health');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Workout)); });
  const day = el.querySelector('.wplan')?.textContent || '';
  expect(day).toContain('Push-up');
  expect(day).toContain('Plank');
  expect(day).not.toContain('Bench press');
  expect(el.textContent).toContain('Today I’m following');
});
