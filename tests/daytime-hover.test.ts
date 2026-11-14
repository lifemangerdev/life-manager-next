import { expect, it } from 'vitest';
import { readFileSync } from 'fs';

it("Today's / Tomorrow's start, end and duration boxes show on hover (always on phones, which can't hover)", () => {
  const css = readFileSync('app/globals.css', 'utf8');
  const hover = css.slice(css.lastIndexOf('@media(hover:hover){.daytime-line{display:none}'));
  expect(hover).toContain('.line:hover .daytime-line,.line:focus-within .daytime-line{display:block}');
  expect(hover).toContain('tr:hover .daytime,tr:focus-within .daytime');
});
