import { expect, it } from 'vitest';
import { readFileSync } from 'fs';

it('🕒 Day view: the sentence’s bold words don’t each get button padding that hides the activity title', () => {
  const css = readFileSync('app/globals.css', 'utf8');
  // padding-right was meant for a single block title, not for every <b> in ScheduleActivitySentence
  expect(css).not.toMatch(/\.dayv-card\s+b\{padding-right/);
  expect(css).not.toMatch(/\.dayv-card:has\(\.dayv-edit\)\s+b\{/);
  expect(css).toContain('.dayv-card>b{padding-right:24px}');
  expect(css).toContain('.dayv-card>b,.dayv-sentence{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}');
  // the ▶ / ✎ buttons only cover text when they are visible (hover / focus / touch)
  expect(css).toContain('.dayv-card:has(.dayv-edit):is(:hover,:focus-within)>.dayv-sentence{padding-right:48px}');
  expect(css).toContain('@media(hover:none){');
});
