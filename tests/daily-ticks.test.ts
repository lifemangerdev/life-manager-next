// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  sch: [{ id: 1, title: 'Morning', rec: 'Daily', sub: [{ t: 'Stretch', d: true }, { t: 'Run' }] }, { id: 2, title: 'One-off', rec: 'Once', done: true }, { id: 3, title: 'Untouched', rec: 'Daily' }],
  schi: [{ id: 4, title: 'Read', rec: 'Daily', done: true }, { id: 5, title: 'Skip', rec: 'Daily', missed: true }],
};
const patch = vi.fn(), setKey = vi.fn();
const store: any = { S: {}, list: (k: string) => rows[k] || [], patch, setKey };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

const run = async () => {
  const { DailyTicksReset } = await import('@/components/pages/planner');
  const root = createRoot(document.createElement('div'));
  await act(async () => { root.render(h(DailyTicksReset)); });
  await act(async () => { root.unmount(); });
};

it('the first run only notes the day', async () => {
  await run();
  expect(patch).not.toHaveBeenCalled();
  expect(setKey.mock.calls[0][0]).toBe('schTickDay');
});

it('nothing clears twice in a day', async () => {
  patch.mockClear(); setKey.mockClear();
  const { today } = await import('@/lib/util');
  store.S = { schTickDay: today() };
  await run();
  expect(patch).not.toHaveBeenCalled();
  expect(setKey).not.toHaveBeenCalled();
});

it('a new day unticks activities and sub-activities in both schedules, not one-offs', async () => {
  patch.mockClear();
  store.S = { schTickDay: '2020-01-01' };
  await run();
  const done = patch.mock.calls.map(([k, id]) => `${k}${id}`);
  expect(done).toEqual(['sch1', 'schi4', 'schi5']);
  const first = patch.mock.calls[0][2];
  expect(first.done).toBe(false);
  expect(first.sub.map((x: any) => [x.t, !!x.d])).toEqual([['Stretch', false], ['Run', false]]);
});
