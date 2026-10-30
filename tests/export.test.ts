// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { pageSheets, registerSheet, rowCount, splitForPages } from '@/lib/export';

const page = (html: string) => { const d = document.createElement('div'); d.innerHTML = html; return d; };
const table = (n: number) => `<table><thead><tr><th>Name</th></tr></thead><tbody>${Array.from({ length: n }, (_, i) => `<tr><td>R${i}</td></tr>`).join('')}</tbody></table>`;

describe('exporting a page', () => {
  it('splits long lists, keeping every row once and the heading each time', () => {
    const parts = splitForPages(page(table(120)), 50);
    expect(parts).toHaveLength(3);
    expect(parts.map(rowCount)).toEqual([50, 50, 20]);
    expect(parts.every((p) => p.querySelector('th'))).toBe(true);
    expect(parts.flatMap((p) => [...p.querySelectorAll('td')].map((c) => c.textContent))).toEqual(Array.from({ length: 120 }, (_, i) => `R${i}`));
  });
  it('leaves a short list alone', () => { const p = page(table(3)); expect(splitForPages(p)).toEqual([p]); });
  it('uses the lists on the page, skipping empty ones and naming them after the page', () => {
    const off = [registerSheet(() => ({ name: '', head: ['A'], rows: [['1']] })), registerSheet(() => ({ name: 'Empty', head: ['A'], rows: [] }))];
    expect(pageSheets(page(''), 'Music')).toEqual([{ name: 'Music', head: ['A'], rows: [['1']] }]);
    off.forEach((f) => f());
  });
  it('falls back to tables drawn on a custom page, and finds nothing on one with none', () => {
    expect(pageSheets(page(table(2)), 'Notes')[0]).toEqual({ name: 'Notes', head: ['Name'], rows: [['R0'], ['R1']] });
    expect(pageSheets(page('<p>hi</p>'), 'X')).toEqual([]);
  });
});
