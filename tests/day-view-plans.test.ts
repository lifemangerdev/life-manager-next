import { describe, expect, it } from 'vitest';
import { plansOn, DAY_STEPS } from '@/components/pages/planner';

const lists: Record<string, any[]> = {
  todo: [
    { id: 1, text: 'Call bank', due: '2026-11-16', from: '10:00', to: '10:45' },
    { id: 2, text: 'Write report', due: '2026-11-16', from: '14:00', dur: 90 },
    { id: 3, text: 'Pay rent', due: '2026-11-16', dueT: '18:00' },
    { id: 4, text: 'Buy milk', due: '2026-11-16' },
    { id: 5, text: 'Done one', due: '2026-11-16', from: '09:00', status: 'Completed' },
    { id: 6, text: 'Other day', due: '2026-11-17', from: '09:00' },
  ],
  ev: [{ id: 1, title: 'Dentist', date: '2026-11-16', time: '16:30' }, { id: 2, title: 'Holiday', date: '2026-11-16' }],
  mt: [{ id: 1, title: 'Standup', date: '2026-11-16', time: '09:30' }],
  goal: [{ id: 1, title: 'Run 5k', by: '2026-11-16' }, { id: 2, title: 'Learn Spanish', start: '2026-11-16' }, { id: 3, title: 'Old', by: '2026-11-16', status: 'Completed' }],
};
const list = (k: string) => lists[k] || [];

describe('⏱️ time blocking in the Day view', () => {
  it('places the day’s open to-dos and events at their times, and the rest as anytime chips', () => {
    const { timed, anytime } = plansOn('2026-11-16', list);
    const at = (t: string) => timed.find((x) => x.title === t);
    expect(at('Call bank')).toMatchObject({ s: 600, e: 645, kind: 'todo' });
    expect(at('Write report')).toMatchObject({ s: 840, e: 930 });
    expect(at('Pay rent')).toMatchObject({ s: 1080, e: 1110 });
    expect(at('Dentist')).toMatchObject({ s: 990, e: 1020, kind: 'ev' });
    expect(at('Standup')).toMatchObject({ s: 570, kind: 'ev', ic: '💼' });
    expect(timed.some((x) => x.title === 'Done one' || x.title === 'Other day')).toBe(false);
    expect(anytime.map((x) => x.title)).toEqual(['Buy milk', '📌 Holiday', '🏔️ Run 5k (target)', '▶️ Learn Spanish starts']);
  });
  it('leaves out what is switched off', () => {
    const { timed, anytime } = plansOn('2026-11-16', list, { todo: false, goal: false, ev: true });
    expect(timed.every((x) => x.kind === 'ev')).toBe(true);
    expect(anytime.map((x) => x.title)).toEqual(['📌 Holiday']);
  });
  it('offers a grid every 15, 30, 45 minutes or 1 hour, finer ones taller', () => {
    expect(DAY_STEPS.map(([m]) => m)).toEqual([15, 30, 45, 60]);
    expect(DAY_STEPS.map(([, , px]) => px)).toEqual([...DAY_STEPS.map(([, , px]) => px)].sort((a, b) => b - a));
  });
});
