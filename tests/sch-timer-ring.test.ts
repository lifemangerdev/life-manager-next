import { expect, it } from 'vitest';
import { schPlanMins } from '@/lib/timerCore';

const at = (hhmm: string) => { const d = new Date('2026-11-20T00:00'); const [h, m] = hhmm.split(':').map(Number); d.setHours(h, m, 0, 0); return d; };

it('⏰ a schedule activity’s timer rings at its end: minutes left during it, its length before or after', () => {
  const gym = { from: '06:00', to: '07:00' };
  expect(schPlanMins(gym, at('06:20'))).toBe(40);
  expect(schPlanMins(gym, at('05:00'))).toBe(60);
  expect(schPlanMins(gym, at('09:00'))).toBe(60);
  expect(schPlanMins({ from: '23:30', to: '00:30' }, at('23:50'))).toBe(40); // past midnight
  expect(schPlanMins({ from: '06:00' }, at('06:10'))).toBe(0); // no end time: no ring
});
