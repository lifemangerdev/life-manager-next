import { expect, it } from 'vitest';
import { readFileSync } from 'fs';

it('Settings has a note that shows at the top of every page', () => {
  const settings = readFileSync('components/pages/settings.tsx', 'utf8');
  expect(settings).toContain('<Card title="📌 Note on every screen">');
  expect(settings).toMatch(/<textarea name="topNote"[^>]*defaultValue=\{p\.topNote \|\| ''\}/);
  const shell = readFileSync('components/Shell.tsx', 'utf8');
  // in the shell, right under the top strip, so every page shows it; empty hides it
  expect(shell).toMatch(/<(?:NowNext|Suspense[^\n]*<ScheduleStrip) [^\n]*\n\s*\{\/\* 📌[^\n]*\n\s*\{!readOnly && String\(S\.prof\?\.topNote \|\| ''\)\.trim\(\) \? <p className="top-note"/);
});

it('the note stays in sight when scrolling, just under the top strip', () => {
  const css = readFileSync('app/globals.css', 'utf8');
  expect(css).toMatch(/\.top-note\{position:sticky;top:0;z-index:29;/);
  const shell = readFileSync('components/Shell.tsx', 'utf8');
  expect(shell).toContain('<p className="top-note" role="note" ref={stickUnderStrip}>');
  expect(shell).toMatch(/function stickUnderStrip[\s\S]*?\.nownext-bar[\s\S]*?el\.style\.top = /);
});
