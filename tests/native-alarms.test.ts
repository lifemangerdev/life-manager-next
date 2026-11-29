import { describe, expect, it } from 'vitest';
import { alarmId, upcomingAlarms } from '@/components/NativeAlarms';

describe('phone reminders handed to Android', () => {
  const now = new Date('2026-11-06T08:00:00');
  const data: Record<string, any[]> = {
    schi: [{ id: 1, title: 'Gym', from: '09:00', to: '10:00', rec: 'Daily' }, { id: 2, title: 'Early', from: '07:00', rec: 'Daily' }],
    hab: [], todo: [{ id: 3, text: 'Call bank', due: '2026-11-06', dueT: '11:30', status: 'Open' }],
  };
  const list = (k: string) => data[k] || [];
  it('lists what starts later, a few minutes early, nearest first', () => {
    const a = upcomingAlarms(list, { prof: { remLead: 5 } }, now);
    expect(a[0]).toMatchObject({ title: '⏰ Gym', at: new Date('2026-11-06T08:55:00').getTime() });
    expect(a.some((x) => x.title === '⏰ Call bank')).toBe(true);
    // what already started today is left out, tomorrow's is in
    expect(a.filter((x) => x.title === '⏰ Early').map((x) => new Date(x.at).getDate())).toEqual([7, 8]);
  });
  it('none when reminders are off, but the timer still rings', () => {
    const a = upcomingAlarms(list, { prof: { reminders: 'off' }, ttRun: { start: '2026-11-06T07:50:00', plan: 30, task: 'Read' } }, now);
    expect(a.map((x) => x.title)).toEqual(["⏱️ Time's up: Read"]);
  });
  it('uses mobile Do Not Disturb for phone reminders even when the browser setting differs', () => {
    expect(upcomingAlarms(list, { prof: { dndMobile: 'off', dndWeb: 'on' } }, now).some((alarm) => alarm.name === 'Gym')).toBe(true);
    const quiet = upcomingAlarms(list, { prof: { dndMobile: 'on', dndWeb: 'off' }, ttRun: { start: '2026-11-06T07:50:00', plan: 30, task: 'Read' } }, now);
    expect(quiet.map((alarm) => alarm.title)).toEqual(["⏱️ Time's up: Read"]);
  });
  it('gives each reminder a stable id', () => { expect(alarmId('x')).toBe(alarmId('x')); expect(alarmId('x')).not.toBe(alarmId('y')); });
});

describe('spoken reminders on the phone', () => {
  it('each alarm carries what is said when it rings', () => {
    const now = new Date('2026-11-06T08:00:00');
    const list = (k: string) => (k === 'schi' ? [{ id: 1, title: 'Gym', from: '09:00', rec: 'Daily' }] : []);
    const a = upcomingAlarms(list, { prof: { remLead: 5 }, me: { name: 'Dev Garg' }, ttRun: { start: '2026-11-06T07:50:00', plan: 30, task: 'Read' } }, now);
    expect(a.find((x) => x.name === 'Gym')!.say).toMatch(/^Dev, Gym, starts at .*, in 5 minutes\.$/);
    expect(a.find((x) => x.key.startsWith('up|'))!.say).toBe("Dev, Time's up: Read.");
  });
});

describe("today's own times", () => {
  it("ring at today's time when it was changed on Today's schedule", () => {
    const now = new Date('2026-11-06T08:00:00');
    const list = (k: string) => (k === 'schi' ? [{ id: 1, title: 'Gym', from: '09:00', to: '10:00', rec: 'Daily', times: { '2026-11-06': { from: '11:00', to: '12:00' } } }] : []);
    const a = upcomingAlarms(list, { prof: { remLead: 5 } }, now).filter((x) => x.title === '⏰ Gym');
    expect(new Date(a[0].at).toTimeString().slice(0, 5)).toBe('10:55');
    // tomorrow: the ideal time again
    expect(new Date(a[1].at).toTimeString().slice(0, 5)).toBe('08:55');
  });
});
