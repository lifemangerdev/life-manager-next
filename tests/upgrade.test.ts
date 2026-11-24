import { describe, expect, it } from 'vitest';
import { upgrade } from '@/lib/upgrade';

// the same data run twice must come out the same: upgrade() runs on every load
const twice = (raw: any) => upgrade(JSON.parse(JSON.stringify(upgrade(JSON.parse(JSON.stringify(raw))))));

describe('upgrade', () => {
  it('empties ingredient macros the form saved as 0, once, keeping set values, a typed \'0\' and a 0 typed later', () => {
    const { bud, macroBlank } = upgrade({ bud: [{ id: 1, nPer: 100, nCal: 0, nPro: '0', nCarb: 12, nFat: 0, nFib: 0 }, { id: 2, name: 'Bag' }] });
    expect(bud[0]).toMatchObject({ nPer: 100, nCal: '', nPro: '0', nCarb: 12, nFat: '', nFib: '' });
    expect(bud[1]).toEqual({ id: 2, name: 'Bag' });
    expect(upgrade({ macroBlank, bud: [{ id: 1, nFat: 0 }] }).bud[0].nFat).toBe(0);
  });

  it('sorts logins into Work and Personal, keeping a set value', () => {
    const { pw } = upgrade({ pw: [{ id: 1, pcat: 'Work' }, { id: 2, brand: 'biz:9' }, { id: 3, brand: 'wk:4' }, { id: 4, pcat: 'Social' }, { id: 5, pcat: 'Work', share: 'Both' }] });
    expect(pw.map((r: any) => r.share)).toEqual(['Work', 'Work', 'Work', 'Personal', 'Both']);
  });

  it('turns a downloaded software into ticks for its platforms only', () => {
    const { sw } = upgrade({ sw: [{ id: 1, stock: true, plat: ['Mobile application'] }, { id: 2, stock: true, plat: ['Mobile application', 'Desktop application'] }, { id: 3, plat: ['Desktop application'] }] });
    expect([sw[0].dlm, sw[0].dld]).toEqual([true, false]);
    expect([sw[1].dlm, sw[1].dld]).toEqual([true, true]);
    expect(sw[2].dlm).toBeUndefined();
  });

  it('never undoes a platform someone unticked later', () => {
    const { sw } = upgrade({ sw: [{ id: 1, stock: true, dlm: false, dld: true, plat: ['Mobile application', 'Desktop application'] }] });
    expect([sw[0].dlm, sw[0].dld]).toEqual([false, true]);
  });

  it('moves a saved backup schedule to daily once', () => {
    expect(upgrade({ bak: { freq: 'weekly' } }).bak).toMatchObject({ freq: 'daily', daily7: true });
    expect(upgrade({ bak: { freq: 'off', daily7: true } }).bak.freq).toBe('off');
  });

  it('keeps every row: nothing is dropped from contacts, vendors or budgets', () => {
    const raw = { con: [{ id: 1, name: 'A' }, { id: 2, name: 'B', side: 'Professional', rel: ['Friend'] }], ven: [{ id: 3, name: 'V', con: 1 }], bud: [{ id: 4, name: 'X' }] };
    const out = upgrade(JSON.parse(JSON.stringify(raw)));
    expect(out.con).toHaveLength(2);
    expect(out.ven).toEqual(raw.ven);
    expect(out.bud).toEqual(raw.bud);
  });

  it('gives the same result when run again', () => {
    const raw = { pw: [{ id: 1, pcat: 'Work' }], sw: [{ id: 2, stock: true, plat: ['Mobile application'] }], con: [{ id: 3, name: 'A' }], bak: { freq: 'weekly' }, sch: [{ id: 4, days: ['Monday'] }] };
    const once = upgrade(JSON.parse(JSON.stringify(raw)));
    expect(twice(raw)).toEqual(once);
  });
});
describe('the daily calorie goal', () => {
  it('moves out of the Goals list key, and leaves real goals alone', () => {
    const old = upgrade({ goal: 1800 });
    expect(old.calGoal).toBe(1800);
    expect(old.goal).toBeUndefined();
    const rows = [{ id: 1, title: 'Run a marathon', share: 'Personal' }];
    expect(upgrade({ goal: rows }).goal).toEqual(rows);
  });
});

describe('goals saved before they asked', () => {
  it('count as work when for a business or job, else personal', () => {
    const out = upgrade({ goal: [{ id: 1 }, { id: 2, biz: ['wk:3'] }, { id: 3, share: 'Both' }] });
    expect(out.goal.map((g: any) => g.share)).toEqual(['Personal', 'Work', 'Both']);
  });
});

describe('goals and Staff', () => {
  it('simplify old goal statuses', () => {
    const out = upgrade({ goal: [{ id: 1, status: 'Achieved', share: 'Work' }, { id: 2, status: 'On hold', share: 'Work' }, { id: 3, status: 'In progress', share: 'Work' }] });
    expect(out.goal.map((g: any) => g.status)).toEqual(['Completed', 'Not started', 'In progress']);
  });
  it('makes Staff a business area once, with the finance category\'s name', () => {
    const one = upgrade({ bcat: [{ name: 'Staff', icon: '👷' }], wcat: [{ id: 1, name: 'Kitchen' }] });
    expect(one.wcat.map((c: any) => [c.name, c.icon])).toEqual([['Kitchen', undefined], ['Staff', '👷']]);
    // removed later: not put back
    expect(upgrade({ ...one, wcat: [{ id: 1, name: 'Kitchen' }] }).wcat).toHaveLength(1);
    expect(upgrade({ bcat: [{ name: 'Rent' }] }).wcat).toBeUndefined();
  });
});

describe('logins', () => {
  it('move an email out of the username box, once', () => {
    const out = upgrade({ pw: [{ id: 1, user: 'me@x.com' }, { id: 2, user: 'dev_garg' }, { id: 3, user: 'a@b.co', email: 'c@d.co' }] });
    expect(out.pw.map((r: any) => [r.user, r.email])).toEqual([['', 'me@x.com'], ['dev_garg', undefined], ['a@b.co', 'c@d.co']]);
    expect(twice({ pw: [{ id: 1, user: 'me@x.com' }] }).pw[0]).toMatchObject({ user: '', email: 'me@x.com' });
  });
});

it('unifies personal vendor people with the shared Vendor relationship without changing their mode', () => {
  const raw = { con: [
    { id: 1, side: 'Personal', personalVendor: true },
    { id: 2, side: 'Both', personalVendor: true, bizRel: ['Team', 'Vendor'], biz: ['7'] },
    { id: 3, side: 'Personal', personalVendor: false },
  ] };
  const contacts = twice(raw).con;
  expect(contacts[0]).toMatchObject({ side: 'Personal', bizRel: ['Vendor'] });
  expect(contacts[1]).toMatchObject({ side: 'Both', bizRel: ['Team', 'Vendor'], biz: ['7'] });
  expect(contacts.every((c: any) => !('personalVendor' in c))).toBe(true);
  expect(contacts[2].bizRel).toBeUndefined();
});
