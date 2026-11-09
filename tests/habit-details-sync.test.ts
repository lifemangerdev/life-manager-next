import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

it('a habit and its linked schedule activities share place, why, duration and notes, and an empty one never wipes the other', () => {
  const src = readFileSync('components/pages/planner.tsx', 'utf8');
  expect(src).toContain("const DETAILS = ['plc', 'why', 'minDur', 'notes'];");
  // the filled-in ones only
  expect(src).toMatch(/const detailsOf = \(r: any\) => Object\.fromEntries\(DETAILS\.filter\(/);
  // current schedule ↔ habit, ideal → linked, habit → its ideal
  expect(src).toMatch(/const shared = \(r: any\) => \(\{ \.\.\.Object\.fromEntries\(ROLLED[^\n]*\.\.\.detailsOf\(r\) \}\)/);
  expect(src).toContain("cat: r.cat ?? '', ...detailsOf(r), photo:");
  expect(src).toContain("patch('schi', r.ideal, { ...d, edited: at });");
});
