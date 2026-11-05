import { describe, expect, it } from 'vitest';
import { keepTicks, ticksOf } from '@/components/pages/planner';

describe('yesterday’s schedule ticks', () => {
  it('keeps the day’s ticks of an activity and its steps', () => {
    const r = { done: false, missed: false, sub: [{ t: 'Stretch', d: true }, { t: 'Run' }, { t: 'Shower', x: 1 }] };
    expect(ticksOf(r)).toEqual({ done: false, missed: false, sub: [{ t: 'Stretch', d: true }, { t: 'Run' }, { t: 'Shower', x: 1 }] });
  });
  it('keeps only the latest 7 days', () => {
    let r: any = {};
    for (let d = 1; d <= 9; d++) r = { ticks: keepTicks(r, `2026-11-0${d}`, { done: true }) };
    expect(Object.keys(r.ticks)).toEqual(['2026-11-09', '2026-11-08', '2026-11-07', '2026-11-06', '2026-11-05', '2026-11-04', '2026-11-03']);
  });
});
