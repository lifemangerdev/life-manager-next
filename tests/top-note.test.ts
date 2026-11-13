import { expect, it } from 'vitest';
import { readFileSync } from 'fs';

it('Settings has a note that shows at the top of every page', () => {
  const settings = readFileSync('components/pages/settings.tsx', 'utf8');
  expect(settings).toContain('<Card title="📌 Note on every screen">');
  expect(settings).toMatch(/<textarea name="topNote"[^>]*defaultValue=\{p\.topNote \|\| ''\}/);
  const shell = readFileSync('components/Shell.tsx', 'utf8');
  // in the shell, right under the top strip, so every page shows it; empty hides it
  expect(shell).toMatch(/<NowNext [^\n]*\n\s*\{\/\* 📌[^\n]*\n\s*\{!readOnly && String\(S\.prof\?\.topNote \|\| ''\)\.trim\(\) \? <p className="top-note"/);
});
