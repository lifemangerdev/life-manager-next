import { expect, it } from 'vitest';
import { readFileSync } from 'fs';

const read = (p: string) => readFileSync(p, 'utf8');

it('Appearance offers a Glass style, applied as data-look on the page', () => {
  const settings = read('components/pages/settings.tsx');
  expect(settings).toMatch(/name="look" defaultValue=\{p\.look \|\| 'solid'\}/);
  expect(settings).toContain('<option value="glass">');
  const shell = read('components/Shell.tsx');
  expect(shell).toContain("if (p.look === 'glass') r.dataset.look = 'glass'; else delete r.dataset.look;");
  expect(shell).toMatch(/\[p\.mode, p\.accent, p\.font, p\.darkFrom, p\.darkTo, p\.look(, p\.gmapsKey)?\]/);
});

it('glass surfaces are see-through in light and dark, and cards carry no filter that would trap pop-ups', () => {
  const css = read('app/material.css');
  expect(css).toMatch(/:root\[data-look="glass"\]\{[^}]*--sf:rgba\(255,255,255,\.\d+\)/);
  expect(css).toMatch(/:root\[data-look="glass"\]\[data-theme="dark"\]\{[^}]*--sf:rgba\(/);
  expect(css).toMatch(/:root\[data-look="glass"\]\[data-theme="auto"\]/);
  expect(css).not.toMatch(/data-look="glass"\] \.card[^{]*\{[^}]*backdrop-filter/);
});

it('in Glass, the full-page view (a journal entry) and sticky bars are solid, so the page behind does not show through', () => {
  const css = read('app/material.css');
  expect(css).toMatch(/:root\[data-look="glass"\] \.fullv\{background:[^}]*color-mix\(in srgb,var\(--glass-tint\) 94%,#888\)\)\}/);
  expect(css).toMatch(/:root\[data-look="glass"\] \.fullv-page\{background:var\(--glass-solid\)/);
  for (const s of ['.fullv-bar', '.modal .tb', '.tw thead th', 'table.sheet th', '.sort-bar', '.selbar']) expect(css).toContain(`:root[data-look="glass"] ${s}`);
});

it('in Glass, a table is one even panel: frozen columns, header, hover and ticked rows match it', () => {
  const css = read('app/material.css');
  expect(css).toContain(':root[data-look="glass"] .tw{background:var(--glass-solid);');
  expect(css).toContain(':root[data-look="glass"] table.freeze td.selcol,:root[data-look="glass"] table.freeze td.tname{background:var(--glass-solid)}');
  expect(css).toMatch(/:root\[data-look="glass"\] \.tw thead th\{background:color-mix\(in srgb,var\(--ac\) 12%,var\(--glass-solid\)\)!important\}/);
});
