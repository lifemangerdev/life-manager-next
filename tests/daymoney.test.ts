import { describe, expect, it } from 'vitest';
import { dayMoney } from '@/lib/daymoney';

const D = '2026-10-31';
const lists = {
  inc: [{ date: D, type: 'Earning', amt: 1000 }, { date: D, type: 'Family', amt: 200 }, { date: D, type: 'Friends', amt: 300, owe: true }, { date: D, type: 'Bank loan', amt: 400 }, { date: '2026-10-01', type: 'Earning', amt: 9 }],
  exp: [{ date: D, desc: 'Rice', amt: 100, nw: 'Need' }, { date: D, desc: 'Game', amt: 50, nw: 'Want' }, { date: D, desc: 'Tea', amt: 5 }, { date: D, desc: 'Temple', cat: 'Gifts & Donations', amt: 20 }, { date: D, desc: 'Car EMI', amt: 30 }, { date: '2026-10-01', desc: 'Old', amt: 9 }],
  debt: [{ direction: 'Lent', bal: 70, created: `${D}T10:00:00Z` }, { direction: 'Lent', bal: 9, created: '2026-10-01T10:00:00Z' }, { direction: 'Owed', bal: 500 }, { bal: 100 }],
  inv: [{ cost: 40, date: D }, { cost: 9, date: '2026-10-01' }],
  bank: [{ bal: 1000 }, { bal: 250 }],
};

describe('a day of money', () => {
  const m = dayMoney(D, lists, (r) => r.nw || '');
  it('splits money in', () => expect(m).toMatchObject({ in: 1900, earning: 1000, got: 200, taken: 700 }));
  it('splits money out, and each part adds up', () => {
    expect(m).toMatchObject({ spent: 155, needs: 100, wants: 50, donated: 20, cleared: 30, lent: 70, invested: 40 });
    expect(m.out).toBe(m.spent + m.donated + m.cleared + m.lent + m.invested);
  });
  it('totals what is in the bank and owed', () => expect(m).toMatchObject({ bank: 1250, debt: 600 }));
});
