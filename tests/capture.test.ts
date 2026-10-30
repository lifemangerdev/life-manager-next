import { describe, expect, it } from 'vitest';
import { parseCapture } from '@/lib/capture';

const T = '2026-10-30'; // a Friday
const p = (s: string) => parseCapture(s, T);

describe('quick capture', () => {
  it('reads expenses', () => {
    expect(p('paid airtel 499')).toMatchObject({ kind: 'exp', amt: 499, text: 'Airtel', merch: 'Airtel', date: T });
    expect(p('paid 200 to Rahul for lunch')).toMatchObject({ kind: 'exp', amt: 200, text: 'Lunch', merch: 'Rahul' });
    expect(p('spent ₹1,250 on groceries by cash')).toMatchObject({ kind: 'exp', amt: 1250, text: 'Groceries', pay: 'Cash' });
    expect(p('bought shoes 2k yesterday')).toMatchObject({ kind: 'exp', amt: 2000, text: 'Shoes', date: '2026-10-29' });
    expect(p('rs 50 chai')).toMatchObject({ kind: 'exp', amt: 50, text: 'Chai' });
  });
  it('reads money in', () => {
    expect(p('got salary 50000')).toMatchObject({ kind: 'inc', amt: 50000, text: 'Salary' });
    expect(p('received 500 from Asha')).toMatchObject({ kind: 'inc', amt: 500, merch: 'Asha' });
  });
  it('treats everything else as a task, with its date and time', () => {
    expect(p('call Rahul tomorrow at 5pm')).toMatchObject({ kind: 'todo', text: 'Call Rahul', date: '2026-10-31', dated: true, time: '17:00', amt: 0 });
    expect(p('dentist on monday')).toMatchObject({ kind: 'todo', text: 'Dentist', date: '2026-11-02' });
    expect(p('dentist friday').date).toBe('2026-11-06');
    expect(p('buy 2 kg rice')).toMatchObject({ kind: 'todo', text: 'Buy 2 kg rice', dated: false });
    expect(p('pay rent')).toMatchObject({ kind: 'todo', text: 'Pay rent' });
    expect(p('read 20 pages').kind).toBe('todo');
  });
  it('reads contacts, without mistaking the number for money', () => {
    expect(p('Asha 98765 43210')).toMatchObject({ kind: 'con', text: 'Asha', phone: '9876543210', amt: 0 });
    expect(p('Rahul +919876543210')).toMatchObject({ kind: 'con', phone: '9876543210' });
  });
  it('follows a chosen type', () => {
    expect(p('note: paid 500 is too much')).toMatchObject({ kind: 'note', text: 'Paid 500 is too much' });
    expect(p('idea: app for 100 people')).toMatchObject({ kind: 'idea', text: 'App for 100 people' });
    expect(p('task: paid plan 500').kind).toBe('todo');
  });
});
