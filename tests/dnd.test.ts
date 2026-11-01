// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { dndOn } from '@/lib/dnd';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const store: any = { S: { prof: {} }, list: () => [], add() {}, patch() {}, setKey() {} };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

const at = (t: string) => new Date(`2026-11-01T${t}:00`);
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(at('10:00')); localStorage.clear(); });
afterEach(() => { vi.useRealTimers(); });

it('is on when switched on, and during quiet hours, even past midnight', () => {
  expect(dndOn({ dnd: 'on' })).toBe(true);
  expect(dndOn({ dnd: 'off' })).toBe(false);
  expect(dndOn({ dndFrom: '22:00' })).toBe(false);
  const night = { dndFrom: '22:00', dndTo: '07:00' };
  expect(dndOn(night, at('23:00'))).toBe(true);
  expect(dndOn(night, at('06:59'))).toBe(true);
  expect(dndOn(night, at('07:00'))).toBe(false);
  expect(dndOn({ dndFrom: '09:00', dndTo: '17:00' }, at('10:00'))).toBe(true);
  expect(dndOn({ dndFrom: '09:00', dndTo: '17:00' }, at('17:00'))).toBe(false);
});

const show = async (prof: any, run?: any) => {
  const { Reminders } = await import('@/components/Reminders');
  const { RUN_KEY } = await import('@/components/pages/timer');
  store.S = { prof, [RUN_KEY]: run };
  store.list = (k: string) => (k === 'todo' ? [{ id: 1, text: 'Call bank', due: '2026-11-01', from: '10:01', status: 'Not started' }] : []);
  const el = document.createElement('div');
  await act(async () => { createRoot(el).render(h(Reminders)); });
  return el;
};

it('keeps reminders quiet but lets the timer ring', async () => {
  expect((await show({})).textContent).toContain('Call bank');
  localStorage.clear();
  const quiet = await show({ dnd: 'on' }, { start: at('09:00').toISOString(), plan: 5, task: 'Deep work' });
  expect(quiet.textContent).not.toContain('Call bank');
  expect(quiet.textContent).toContain('Deep work');
});

it('the timer rings with its own sound, leaving the others alone', async () => {
  const { ringSound } = await import('@/components/Reminders');
  const prof = { alarmSound: 'pop', alarmSoundWork: 'bell', alarmSoundTimer: 'siren' };
  expect(ringSound([{ up: true }], prof)).toBe('siren');
  expect(ringSound([{ work: true }, { up: true }], prof)).toBe('siren');
  expect(ringSound([{}], prof)).toBe('pop');
  expect(ringSound([{ work: true }], prof)).toBe('bell');
  expect(ringSound([{ sound: 'chime' }], prof)).toBe('chime');
  expect(ringSound([{ up: true }], { alarmSound: 'pop' })).toBe('pop');
});
