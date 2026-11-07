import { describe, expect, it } from 'vitest';
import { followDue, needsToday, nextBudgetDate, renewals, weeklyReview } from '@/lib/today';

const T = '2026-10-30';
const db = (d: Record<string, any[]>) => (k: string) => d[k] || [];

describe('what needs me today', () => {
  it('lists overdue and due tasks, not later or finished ones', () => {
    const n = needsToday(db({ todo: [{ id: 1, text: 'Old', due: '2026-10-28' }, { id: 2, text: 'Now', due: T }, { id: 3, text: 'Later', due: '2026-11-02' }, { id: 4, text: 'Done', due: T, status: 'Completed' }, { id: 5, text: 'No date' }] }), T);
    expect(n.map((x) => x.title)).toEqual(['Old', 'Now']);
    expect(n[0].detail).toContain('2 days ago');
  });
  it('shows bills due within 3 days unless paid', () => {
    const bud = [{ id: 1, name: 'Rent', rec: 'Monthly', mday: 1, lim: 9000 }, { id: 2, name: 'Far', rec: 'Monthly', mday: 20 }, { id: 3, name: 'Daily', rec: 'Daily' }];
    expect(needsToday(db({ bud }), T).map((x) => x.title)).toEqual(['Rent']);
    expect(needsToday(db({ bud, exp: [{ bud: 1, date: '2026-10-29' }] }), T)).toEqual([]);
  });
  it('shows birthdays across the year end, and skips archived people', () => {
    expect(needsToday(db({ con: [{ id: 1, name: 'A', bday: '1990-10-31' }, { id: 2, name: 'B', bday: '1990-10-31', arch: true }, { id: 3, name: 'C', bday: '1990-12-25' }] }), T).map((x) => x.title)).toEqual(['A']);
    expect(needsToday(db({ con: [{ id: 1, name: 'NY', bday: '1990-01-01' }] }), '2026-12-30')[0].days).toBe(2);
  });
  it('applies the Personal / Work switch', () => {
    const d = db({ todo: [{ id: 1, text: 'P', due: T }, { id: 2, text: 'W', due: T, cat: 'Work' }] });
    expect(needsToday(d, T, (_, r) => r.cat !== 'Work').map((x) => x.title)).toEqual(['P']);
  });
});

describe('budget dates', () => {
  it('finds the next date, clamping short months', () => {
    expect(nextBudgetDate({ rec: 'Monthly', mday: 31 }, '2026-11-01')).toBe('2026-11-30');
    expect(nextBudgetDate({ rec: 'Monthly', mday: 5 }, T)).toBe('2026-11-05');
    expect(nextBudgetDate({ rec: 'Monthly', mday: 30 }, T)).toBe(T);
    expect(nextBudgetDate({ rec: 'Yearly', mday: 2, ymon: 'January' }, T)).toBe('2027-01-02');
    expect(nextBudgetDate({ rec: 'Quarterly', mday: 1 }, T)).toBe('2027-01-01');
    expect(nextBudgetDate({ rec: 'Daily' }, T)).toBe('');
    expect(nextBudgetDate({ rec: 'Monthly' }, T)).toBe('');
  });
});

describe('renewals', () => {
  it('warns 30 days ahead, keeps expired ones, and includes subscriptions', () => {
    const r = renewals(db({ psp: [{ id: 1, expd: '2026-11-20' }], cdoc: [{ id: 2, title: 'Car insurance', expd: '2026-10-01' }, { id: 3, title: 'Far', expd: '2027-06-01' }], dlc: [{ id: 4, kind: 'Driving Licence', valid: '2026-11-01' }], bud: [{ id: 5, name: 'Netflix', sw: 9, rec: 'Monthly', mday: 2 }, { id: 6, name: 'Not software', rec: 'Monthly', mday: 2 }] }), T);
    expect(r.map((x) => x.title)).toEqual(['Car insurance', 'Driving Licence', 'Netflix', 'Passport']);
    expect(r[0].detail).toContain('Expired');
  });
});

describe('follow-ups', () => {
  it('uses the set date first, then last spoke plus how often', () => {
    expect(followDue({ followOn: '2026-11-01', followEvery: 'Every week', last: '2026-01-01' }, T)).toBe('2026-11-01');
    expect(followDue({ followEvery: 'Every week', last: '2026-10-20' }, T)).toBe('2026-10-27');
    expect(followDue({ followEvery: 'Every month' }, T)).toBe(T);
    expect(followDue({ last: '2020-01-01' }, T)).toBe('');
    expect(followDue({ followEvery: 'Every week', arch: true }, T)).toBe('');
  });
  it('appear in the list only when due', () => {
    const n = needsToday(db({ con: [{ id: 1, name: 'Due', followEvery: 'Every week', last: '2026-10-01' }, { id: 2, name: 'Spoke', followEvery: 'Every week', last: '2026-10-29' }] }), T);
    expect(n.map((x) => x.title)).toEqual(['Due']);
  });
});

describe('weekly review', () => {
  it('adds up the last 7 days against the 7 before', () => {
    const r = weeklyReview(db({
      exp: [{ date: T, amt: 100 }, { date: '2026-10-24', amt: 50 }, { date: '2026-10-23', amt: 70 }, { date: '2026-10-01', amt: 999 }],
      todo: [{ due: '2026-10-29', status: 'Completed' }, { due: '2026-10-29' }, { due: T }, { due: '2026-10-01' }],
      hab: [{ id: 1, log: { [T]: 1, '2026-10-29': 'x' } }, { id: 2, arch: true, log: { [T]: 1 } }],
      con: [{ id: 1, followEvery: 'Every week' }],
    }), T, () => true);
    expect(r).toMatchObject({ spent: 150, spentBefore: 70, tasksDone: 1, tasksMissed: 1, habitsKept: 1, habitsDue: 7, toContact: 1 });
  });
});

describe('payment and usage recurring', () => {
  it('cost per use shares what is paid over the uses', async () => {
    const { costPerUse } = await import('@/lib/habbudget');
    expect(costPerUse({ rec: 'Monthly', use: 'Daily', lim: 365 })).toBeCloseTo(12);
    expect(costPerUse({ rec: 'Quarterly', use: 'Weekly', lim: 1300, useDays: ['Monday', 'Friday'] })).toBeCloseTo((1300 * 3.5) / (365 / 4));
    expect(costPerUse({ rec: 'Monthly', lim: 100 })).toBe(0);
    expect(costPerUse({ rec: 'One-time', use: 'Daily', lim: 100 })).toBe(0);
  });
  it('a habit follows usage; the payment schedule stays put', async () => {
    const { habBudgetPatch, habitFromBudget } = await import('@/lib/habbudget');
    const b = { rec: 'Quarterly', mday: 1, use: 'Weekly', useDays: ['Monday'], lim: 1300, ideal: 1300 };
    expect(habitFromBudget(b)).toMatchObject({ rec: 'Weekly', days: ['Monday'] });
    expect(habBudgetPatch(b, { rec: 'Daily' })).toEqual({ use: 'Daily', useDays: [] });
    expect(habBudgetPatch(b, { rec: 'Weekly', days: ['Monday'] })).toBeNull();
    expect(habitFromBudget({ rec: 'Daily', ideal: 50 })).toMatchObject({ rec: 'Daily', cost: 50 });
  });
  it('bills still go by payment, not usage', () => {
    expect(nextBudgetDate({ rec: 'Monthly', use: 'Daily', mday: 5 }, T)).toBe('2026-11-05');
  });
});

describe('important and urgent tasks need you today', () => {
  it('shows them whatever their due date, marked, and leaves others to their due date', () => {
    const rows: Record<string, any[]> = { todo: [
      { id: 1, text: 'Fix the leak', important: true, urgent: true },
      { id: 2, text: 'Pay tax', important: true, urgent: true, due: '2026-11-20' },
      { id: 3, text: 'Read later', important: true },
      { id: 4, text: 'Done one', important: true, urgent: true, status: 'Completed' },
    ] };
    const out = needsToday((k) => rows[k] || [], '2026-11-07');
    expect(out.map((x) => x.title).sort()).toEqual(['Fix the leak', 'Pay tax']);
    expect(out.find((x) => x.title === 'Pay tax')!.detail).toBe('📌🚨 Important & urgent · Due in 13 days');
    expect(out.find((x) => x.title === 'Fix the leak')!.detail).toBe('📌🚨 Important & urgent');
  });
});
