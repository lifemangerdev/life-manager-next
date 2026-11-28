import { expect, it } from 'vitest';
import { type AskAction, propose } from '@/lib/askwrite';

const S = { exp: [{ id: 5, amt: 100, desc: 'Tea' }] };

it('✍️ Ask proposes adds and changes (checked), never saves them itself', () => {
  const out: AskAction[] = [];
  expect(propose(S, 'add_row', { section: 'exp', fields: [{ field: 'amt', value: '200' }, { field: 'date', value: '2026-11-17' }], summary: 'Lunch ₹200' }, out)).toMatchObject({ status: 'proposed' });
  expect(out[0]).toMatchObject({ op: 'add', section: 'exp', values: { amt: 200, date: '2026-11-17' }, label: 'Lunch ₹200' });
  expect(propose(S, 'update_row', { section: 'exp', id: '5', fields: [{ field: 'desc', value: 'Green tea' }] }, out)).toMatchObject({ status: 'proposed' });
  expect(out[1]).toMatchObject({ op: 'update', id: 5, values: { desc: 'Green tea' } });
  // unknown entry, unknown list, protected fields: refused, with what's allowed
  expect(propose(S, 'update_row', { section: 'exp', id: '9', fields: [{ field: 'desc', value: 'x' }] }, out)).toHaveProperty('error');
  expect(propose(S, 'add_row', { section: 'nope', fields: [{ field: 'a', value: 'b' }] }, out)).toHaveProperty('error');
  expect((propose(S, 'add_row', { section: 'bank', fields: [{ field: 'acc', value: '1234' }] }, out) as any).error).toContain('protected');
  expect(out).toHaveLength(2);
});

it('✍️ a dropdown value must be one of its options', async () => {
  const { C } = await import('@/lib/config');
  const sel: any = Object.entries(C).map(([k, c]: any) => [k, c.f?.find((f: any) => f.t === 'select' && Array.isArray(f.o) && f.o.length && typeof f.o[0] === 'string')]).find(([, f]) => f);
  const [k, f] = sel; const out: AskAction[] = [];
  expect((propose({}, 'add_row', { section: k, fields: [{ field: f.n, value: 'zzz-not-an-option' }] }, out) as any).error).toContain('Options:');
  expect(propose({}, 'add_row', { section: k, fields: [{ field: f.n, value: String(f.o[0]).toUpperCase() }] }, out)).toMatchObject({ status: 'proposed' });
  expect((out[0] as any).values[f.n]).toBe(f.o[0]);
});

it('⏱️ Ask starts / stops the Time Tracker and a countdown straight away', () => {
  const out: AskAction[] = [];
  expect(propose({}, 'start_time_tracker', { task: 'Reading', category: 'Study' }, out)).toMatchObject({ status: 'done' });
  expect(propose({}, 'start_countdown', { minutes: 10, label: 'Tea' }, out)).toMatchObject({ status: 'done' });
  expect(propose({}, 'start_countdown', { minutes: 0 }, out)).toHaveProperty('error');
  expect(propose({}, 'stop_time_tracker', {}, out)).toMatchObject({ status: 'done' });
  expect(out.map((a) => a.op)).toEqual(['tracker-start', 'countdown-start', 'tracker-stop']);
  expect(out[1]).toMatchObject({ mins: 10, name: 'Tea' });
});

it('accepts only supported on/off settings and returns a proposal', () => {
  const actions: AskAction[] = [];
  expect(propose({}, 'set_app_setting', { key: 'dnd', value: 'on' }, actions)).toMatchObject({ status: 'proposed' });
  expect(propose({}, 'set_app_setting', { key: 'remHab', value: 'off' }, actions)).toMatchObject({ status: 'proposed' });
  expect(propose({}, 'set_app_setting', { key: 'geminiKey', value: 'off' }, actions)).toHaveProperty('error');
  expect(propose({}, 'set_app_setting', { key: '__proto__', value: 'off' }, actions)).toHaveProperty('error');
  expect(propose({}, 'set_app_setting', { key: 'dnd', value: 'one hour' }, actions)).toHaveProperty('error');
  expect(actions).toMatchObject([{ op: 'setting', key: 'dnd', value: 'on' }, { op: 'setting', key: 'remHab', value: 'off' }]);
});
