import { expect, it } from 'vitest';
import { shortUrl } from '@/lib/links';
import { sitDue, sitStep } from '@/components/SitReminder';

it('🔗 long links show short: the site and the path’s start … end', () => {
  expect(shortUrl('https://www.google.com/')).toBe('google.com');
  expect(shortUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42s&utm_source=x')).toBe('youtube.com/watch?v=dQw4w9WgXcQ');
  const s = shortUrl('https://example.com/blog/2026/11/16/a-really-long-article-title-that-goes-on-and-on?utm_source=newsletter');
  expect(s.length).toBeLessThanOrEqual(42);
  expect(s).toBe('example.com/…/a-really-long-article-tit…');
  expect(s.endsWith('…')).toBe(true);
});

it('🧍 sedentary: an hour of work without a 5-minute break → time to stand up', () => {
  const m = 60e3, T = 1.7e12;
  let s = sitStep(0, 0, T);
  for (let t = T + 2 * m; t <= T + 60 * m; t += 2 * m) s = sitStep(s.start, s.last, t);
  expect(s.start).toBe(T);
  expect(sitDue(s.start, T + 60 * m, 60, 0)).toBe(true);
  expect(sitDue(s.start, T + 59 * m, 60, 0)).toBe(false);
  expect(sitDue(s.start, T + 60 * m, 60, T + 65 * m)).toBe(false); // snoozed
  expect(sitDue(s.start, T + 60 * m, 0, 0)).toBe(false); // off
  // away 6 minutes: a break, so it starts over
  expect(sitStep(s.start, T + 60 * m, T + 66 * m).start).toBe(T + 66 * m);
});

it('📍 Places has its own sidebar entry under Archive (below Lists); 🏢 Organization too, at work', async () => {
  const { NAV } = await import('@/lib/config');
  const ks = NAV.map((n) => n.k);
  expect(ks.indexOf('places')).toBe(ks.indexOf('lists') + 1);
  expect(ks.indexOf('org')).toBe(ks.indexOf('notes') - 1);
  expect(NAV.find((n) => n.k === 'org')?.scope).toBe('work');
  expect(NAV.find((n) => n.k === 'lists')!.subs.some((s) => s.k === 'plc')).toBe(false);
  expect(NAV.find((n) => n.k === 'lists')!.subs.some((s) => s.k === 'ven')).toBe(true);
});
