import { describe, expect, it } from 'vitest';
import { daylight, sunTimes } from '@/lib/sun';

describe('🌅 sunrise and sunset', () => {
  it('New Delhi on 7 Nov 2026: about 6:40 am and 5:31 pm IST', () => {
    const t = sunTimes('2026-11-07', 28.61, 77.21)!;
    // IST is UTC + 5:30
    const ist = (d: Date) => (d.getUTCHours() * 60 + d.getUTCMinutes() + 330) % 1440;
    expect(Math.abs(ist(t.rise) - (6 * 60 + 40))).toBeLessThanOrEqual(3);
    expect(Math.abs(ist(t.set) - (17 * 60 + 31))).toBeLessThanOrEqual(3);
    expect(daylight(t)).toMatch(/^10 h 5\d min$/);
  });
  it('no sunrise in a polar night', () => expect(sunTimes('2026-12-21', 80, 0)).toBeNull());
});
