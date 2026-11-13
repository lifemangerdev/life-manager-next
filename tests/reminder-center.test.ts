import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('⏰ on a phone a reminder pops up in the middle of the screen; on a computer it stays bottom right', () => {
  const css = readFileSync('app/globals.css', 'utf8');
  expect(css).toMatch(/\.rmd\{position:fixed;right:16px;bottom:16px/);
  const phone = css.slice(css.lastIndexOf('@media(max-width:720px){\n.rmd{'));
  expect(phone).toMatch(/\.rmd\{left:50%;right:auto;top:50%;bottom:auto;transform:translate\(-50%,-50%\)/);
  // it comes after the desktop rules (and the Ask Claude button's bottom:72px), so it wins on a phone
  expect(css.lastIndexOf('.rmd{bottom:72px}')).toBeLessThan(css.lastIndexOf('@media(max-width:720px){\n.rmd{'));
});
