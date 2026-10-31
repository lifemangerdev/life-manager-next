import { describe, expect, it } from 'vitest';
import { IMPORT_TAG, parseWords, untouchedImports, wordRows } from '@/lib/wordimport';

describe('importing words', () => {
  it('leaves out headings, blanks, one-letter slips and repeats', () => {
    const { words, repeats } = parseWords('# Rebirth\n## View: All\nCapitalism\n\nv\n  capitalism \nRent control\nFunding\n', ['funding']);
    expect(words).toEqual(['Capitalism', 'Rent control']);
    expect(repeats).toBe(2);
  });
  it('gives every word its own id, clear of those in use', () => {
    const rows = wordRows(['a1', 'b2', 'c3'], [996, 998], 1000);
    expect(new Set(rows.map((r) => r.id)).size).toBe(3);
    expect(rows.every((r) => ![996, 998].includes(r.id) && r.id < 1000 && r.tags[0] === IMPORT_TAG && r.picTried)).toBe(true);
  });
  it('Remove spares a word you have worked on', () => {
    expect(untouchedImports({ tags: [IMPORT_TAG] })).toBe(true);
    expect(untouchedImports({ tags: [IMPORT_TAG], meaning: 'x' })).toBe(false);
    expect(untouchedImports({ tags: ['exam'] })).toBe(false);
  });
});

describe('archiving words', () => {
  it('the sidebar search leaves them out', async () => {
    const { searchData } = await import('@/lib/search');
    const rows = [{ id: 1, word: 'Capitalism' }, { id: 2, word: 'Capitalist', arch: true }];
    const hits = searchData((k) => (k === 'word' ? rows : []), ['capital']);
    expect(hits.map((h) => h.id)).toEqual([1]);
  });
});
