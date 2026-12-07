import { describe, expect, it } from 'vitest';
import { remOn } from '@/components/pages/planner';
import { upcomingAlarms } from '@/components/NativeAlarms';

describe('which reminders are on', () => {
  it('until set: the schedule, habits and to-dos (the retired Current schedule never rings)', () => {
    expect([remOn({}, 'sch'), remOn({}, 'schi'), remOn({}, 'hab'), remOn({}, 'todo')]).toEqual([false, true, true, true]);
    expect([remOn({ remSch: 'on' }, 'sch'), remOn({ remSchi: 'off' }, 'schi')]).toEqual([false, false]);
  });
  it('each can be switched on or off', () => {
    expect(remOn({ remSchi: 'on' }, 'schi')).toBe(true);
    expect(remOn({ remHab: 'off' }, 'hab')).toBe(false);
  });
  it('the phone alarms follow them', () => {
    const data: Record<string, any[]> = { sch: [{ id: 1, title: 'Gym', from: '09:00', rec: 'Daily' }], schi: [{ id: 2, title: 'Read', from: '10:00', rec: 'Daily' }], hab: [], todo: [{ id: 3, text: 'Call', due: '2026-11-06', dueT: '11:00', status: 'Open' }] };
    const titles = (prof: any) => upcomingAlarms((k) => data[k] || [], { prof }, new Date('2026-11-06T08:00:00')).filter((a) => a.at < new Date('2026-11-06T23:00:00').getTime()).map((a) => a.title);
    expect(titles({})).toEqual(['⏰ Read', '⏰ Call']);
    expect(titles({ remTodo: 'off' })).toEqual(['⏰ Read']);
  });
  it('filters schedule alarms by mode while keeping habits and shared activities', () => {
    const row = { from: '09:00', rec: 'Daily' };
    const data: Record<string, any[]> = {
      schi: [
        { ...row, id: 1, title: 'Personal' },
        { ...row, id: 2, title: 'Business', biz: ['biz:1'] },
        { ...row, id: 3, title: 'Shared', share: 'Both' },
      ],
      workSchedule: [{ id: 6, owner: 'biz:1' }],
      workScheduleActivity: [{ ...row, id: 4, scheduleId: '6', title: 'Custom work' }],
      hab: [{ ...row, id: 5, name: 'Habit' }],
    };
    const alarms = (prof: any) => upcomingAlarms((k) => data[k] || [], { prof: { activeWorkSchedules: { 'biz:1': '6' }, ...prof } }, new Date('2026-11-06T08:00:00'))
      .filter((a) => a.at < new Date('2026-11-06T23:00:00').getTime())
      .map((a) => a.name);
    expect(alarms({})).toEqual(['Personal', 'Business', 'Shared', 'Custom work', 'Habit']);
    expect(alarms({ activeWorkSchedules: {} })).toEqual(['Personal', 'Business', 'Shared', 'Habit']);
    expect(alarms({ remScheduleWork: 'off' })).toEqual(['Personal', 'Shared', 'Habit']);
    expect(alarms({ remSchedulePersonal: 'off' })).toEqual(['Business', 'Shared', 'Custom work', 'Habit']);
    expect(alarms({ remSchi: 'off' })).toEqual(['Habit']);
  });

});
