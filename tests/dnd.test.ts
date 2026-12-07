// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { dndOn, dndPatch } from '@/lib/dnd';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const store: any = { S: { prof: {} }, list: () => [], add() {}, patch() {}, setKey() {} };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

const at = (t: string) => new Date(`2026-11-01T${t}:00`);
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(at('10:00')); localStorage.clear(); });
afterEach(() => { vi.useRealTimers(); });

it('is on only when switched on (daily quiet hours are gone; saved ones are ignored)', () => {
  expect(dndOn({ dnd: 'on' })).toBe(true);
  expect(dndOn({ dnd: 'off' })).toBe(false);
  expect(dndOn({ dndFrom: '22:00', dndTo: '07:00' })).toBe(false);
});

it('keeps app settings independent and lets All set both together', () => {
  const prof = { dnd: 'on', ...dndPatch('web', false) };
  expect(dndOn(prof, 'mobile')).toBe(true);
  expect(dndOn(prof, 'web')).toBe(false);
  const allQuiet = { ...prof, ...dndPatch('all', true) };
  expect(dndOn(allQuiet, 'mobile')).toBe(true);
  expect(dndOn(allQuiet, 'web')).toBe(true);
  const allAudible = { ...prof, ...dndPatch('all', false) };
  expect(dndOn(allAudible, 'mobile')).toBe(false);
  expect(dndOn(allAudible, 'web')).toBe(false);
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
  localStorage.clear();
  expect((await show({ dndMobile: 'on', dndWeb: 'off' })).textContent).toContain('Call bank');
  localStorage.clear();
  expect((await show({ dndMobile: 'off', dndWeb: 'on' })).textContent).not.toContain('Call bank');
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

it('temporarily quiets web reminders during a Silent Meditation timer', async () => {
  const { remindersQuiet } = await import('@/lib/dnd');
  const run = { start: at('09:55').toISOString(), plan: 5, task: '🤫 Silent meditation' };
  const prof = { dndWeb: 'off' };
  expect(remindersQuiet(prof, run)).toBe(true);
  expect(dndOn(prof, 'web')).toBe(false);
  expect(remindersQuiet(prof, null)).toBe(false);
  expect(remindersQuiet({ dndWeb: 'on' }, null)).toBe(true);
  expect(remindersQuiet({ ...prof, medDnd: 'off' }, run)).toBe(false);
  expect(remindersQuiet(prof, { ...run, task: 'Om meditation' })).toBe(false);
  const quiet = await show(prof, run);
  expect(quiet.textContent).not.toContain('Call bank');
  expect(quiet.textContent).toContain('Silent meditation');
});
