import { describe, expect, it } from 'vitest';
import { parseCapture, timeEntry } from '@/lib/capture';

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

describe('quick capture: time', () => {
  it('works out how long', () => {
    expect(p('gym 45 min')).toMatchObject({ kind: 'tt', text: 'Gym', mins: 45 });
    expect(p('coding 2h')).toMatchObject({ kind: 'tt', text: 'Coding', mins: 120 });
    expect(p('worked on app 1h 30m')).toMatchObject({ kind: 'tt', text: 'App', mins: 90 });
    expect(p('reading for 1.5 hours')).toMatchObject({ kind: 'tt', text: 'Reading', mins: 90 });
    expect(p('coding 9am to 11am')).toMatchObject({ kind: 'tt', text: 'Coding', mins: 120, from: '09:00', to: '11:00' });
    expect(p('coding 11 to 1pm')).toMatchObject({ mins: 120, from: '11:00', to: '13:00' });
  });
  it('track: with no length is for the timer', () => {
    expect(p('track: reading')).toMatchObject({ kind: 'tt', text: 'Reading', mins: 0 });
  });
  it('leaves other things alone', () => {
    expect(p('paid gym 500').kind).toBe('exp');
    expect(p('call Rahul tomorrow at 5pm')).toMatchObject({ kind: 'todo', time: '17:00', mins: 0 });
    expect(p('meeting tomorrow 1 hour').kind).toBe('todo');
    expect(p('Asha 9876543210').kind).toBe('con');
  });
  it('makes a tracker row: today ending now, a set time, or just a length', () => {
    expect(timeEntry(p('gym 45 min'), T, 600)).toMatchObject({ date: T, task: 'Gym', mins: 45, start: '09:15', end: '10:00' });
    expect(timeEntry(p('gym 1h at 6pm'), T, 600)).toMatchObject({ start: '18:00', end: '19:00' });
    expect(timeEntry(p('yesterday gym 1h'), T, 600)).toMatchObject({ mins: 60, start: '', end: '' });
  });
});

describe('quick capture: things to read, watch or listen to', () => {
  it('go by their prefix, and keep their titles whole', () => {
    expect(p('book: Atomic Habits')).toMatchObject({ kind: 'bk', raw: 'Atomic Habits' });
    expect(p('movie: tomorrow never dies')).toMatchObject({ kind: 'mv', raw: 'Tomorrow never dies' });
    expect(p('song: 500 Miles')).toMatchObject({ kind: 'mus', raw: '500 Miles' });
    expect(p('documentary: Our Planet').kind).toBe('dcm');
    expect(p('course: React 2h').kind).toBe('crs');
    expect(p('vendor: Amul Dairy')).toMatchObject({ kind: 'ven', raw: 'Amul Dairy' });
    expect(p('word: Kick the bucket tomorrow')).toMatchObject({ kind: 'word', raw: 'Kick the bucket tomorrow' });
    expect(p('video: https://youtu.be/abc')).toMatchObject({ kind: 'video', raw: 'https://youtu.be/abc' });
    expect(p('https://www.youtube.com/watch?v=abc')).toMatchObject({ kind: 'video', raw: 'https://www.youtube.com/watch?v=abc' });
    expect(p('Great talk https://vimeo.com/123').kind).toBe('video');
    expect(p('https://open.spotify.com/track/1').kind).toBe('mus');
    expect(p('https://www.udemy.com/course/x').kind).toBe('crs');
    expect(p('https://example.com/page').kind).toBe('todo');
  });
});
