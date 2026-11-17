import { describe, expect, it } from 'vitest';
import { aggregate, overview, searchRows, sectionsFrom } from '@/lib/askdata';

const S = sectionsFrom([
  { key: 'exp', value: [
    { id: 1, desc: 'Flour', amt: 120, cat: 'Diet', date: '2026-11-02', photo: 'data:image/png;base64,xx' },
    { id: 2, desc: 'Petrol', amt: 500, cat: 'Travel', date: '2026-11-03' },
    { id: 3, desc: 'Rice', amt: 80, cat: 'Diet', date: '2026-10-28' },
  ] },
  { key: 'pw', value: [{ id: 1, site: 'Bank', user: 'me', pw: 'hunter2' }] },
  { key: 'word', value: Array.from({ length: 5000 }, (_, i) => ({ id: i, word: `word${i}`, meaning: 'x'.repeat(40) })) },
  { key: 'prof', value: { cur: 'INR', gmapsKey: 'SECRET' } },
  { key: 'vault', value: { salt: 'abc' } },
]);

describe('Ask Claude reads your data in pieces', () => {
  it('returns a useful error for oversized settings and supports selecting smaller fields', () => {
    const large = { settings: { text: 'x'.repeat(60001), enabled: true } };
    expect(searchRows(large, { section: 'settings' })).toHaveProperty('error');
    expect(searchRows(large, { section: 'settings', fields: ['enabled'] })).toEqual({ section: 'settings', settings: { enabled: true } });
  });
  it('never includes secrets, photos or the encryption details', () => {
    const all = JSON.stringify(S);
    expect(all).not.toContain('hunter2');
    expect(all).not.toContain('data:image');
    expect(all).not.toContain('SECRET');
    expect(S.vault).toBeUndefined();
  });
  it('never sends work-sharing credentials or Alexa linking codes to the AI', () => {
    const result = sectionsFrom([
      { key: 'prof', value: { cur: 'INR', workShare: { id: 'shared-id', code: 'private-work-code' } } },
      { key: 'alexa', value: { code: 'private-alexa-code' } },
    ]);
    expect(result).toEqual({ prof: { cur: 'INR' } });
  });
  it('gives a short overview of every list, however big', () => {
    const o = overview(S);
    expect(o).toContain('word — Words / vocabulary: 5000 rows');
    expect(o.length).toBeLessThan(3000);
  });
  it('searches by words and dates, and pages long results', () => {
    expect((searchRows(S, { section: 'exp', query: 'diet', from: '2026-11-01' }) as any).rows).toEqual([{ id: 1, desc: 'Flour', amt: 120, cat: 'Diet', date: '2026-11-02' }]);
    const p = searchRows(S, { section: 'word', limit: 500 }) as any;
    expect(p.matched).toBe(5000);
    expect(p.returned).toBe(500);
    expect(p.more).toMatch(/offset 500/);
    expect(searchRows(S, { section: 'nope' })).toHaveProperty('error');
    expect(searchRows(S, { section: 'prof' })).toEqual({ section: 'prof', settings: { cur: 'INR' } });
  });
  it('totals a list, grouped', () => {
    const a = aggregate(S, { section: 'exp', sum_field: 'amt', group_by: 'cat' }) as any;
    expect(a.sum).toBe(700);
    expect(a.groups).toEqual([{ cat: 'Travel', count: 1, sum: 500 }, { cat: 'Diet', count: 2, sum: 200 }]);
    expect((aggregate(S, { section: 'exp', sum_field: 'amt', from: '2026-11-01', to: '2026-11-30' }) as any).sum).toBe(620);
  });
});
