import { describe, expect, it } from 'vitest';
import { remOn } from '@/components/pages/planner';
import { upcomingAlarms } from '@/components/NativeAlarms';

describe('which reminders are on', () => {
  it('until set: the schedule in use, habits and to-dos', () => {
    expect([remOn({}, 'sch'), remOn({}, 'schi'), remOn({}, 'hab'), remOn({}, 'todo')]).toEqual([true, false, true, true]);
    expect([remOn({ useIdeal: true }, 'sch'), remOn({ useIdeal: true }, 'schi')]).toEqual([false, true]);
  });
  it('each can be switched on or off', () => {
    expect(remOn({ remSchi: 'on' }, 'schi')).toBe(true);
    expect(remOn({ remHab: 'off' }, 'hab')).toBe(false);
  });
  it('the phone alarms follow them', () => {
    const data: Record<string, any[]> = { sch: [{ id: 1, title: 'Gym', from: '09:00', rec: 'Daily' }], schi: [{ id: 2, title: 'Read', from: '10:00', rec: 'Daily' }], hab: [], todo: [{ id: 3, text: 'Call', due: '2026-11-06', dueT: '11:00', status: 'Open' }] };
    const titles = (prof: any) => upcomingAlarms((k) => data[k] || [], { prof }, new Date('2026-11-06T08:00:00')).filter((a) => a.at < new Date('2026-11-06T23:00:00').getTime()).map((a) => a.title);
    expect(titles({})).toEqual(['⏰ Gym', '⏰ Call']);
    expect(titles({ remSchi: 'on', remTodo: 'off' })).toEqual(['⏰ Gym', '⏰ Read']);
  });
});
