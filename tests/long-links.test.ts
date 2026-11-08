import { readFileSync } from 'fs';
import { expect, it } from 'vitest';

it('a long link in notes wraps (a.lk, after the no-wrap .lk buttons)', () => {
  const css = readFileSync('app/globals.css', 'utf8');
  const i = css.lastIndexOf('a.lk{'), j = css.search(/\.lk\{[^}]*white-space:nowrap\}/);
  expect(j).toBeGreaterThan(-1);
  expect(i).toBeGreaterThan(j);
  expect(css.slice(i, css.indexOf('}', i))).toMatch(/white-space:normal;overflow-wrap:anywhere/);
});
