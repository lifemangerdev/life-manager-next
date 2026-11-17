import { expect, it } from 'vitest';
import { searchData } from '@/lib/search';
it('searches organizations and quotes once and returns each match once', () => {
  const visited: string[] = [];
  const hits = searchData((k) => {
    visited.push(k);
    return k === 'ven' ? [{ id: 1, name: 'Unique bakery' }] : k === 'qt' ? [{ id: 2, text: 'Unique quote' }] : [];
  }, ['unique'], 50);
  expect(visited.filter((k) => k === 'ven')).toHaveLength(1);
  expect(visited.filter((k) => k === 'qt')).toHaveLength(1);
  expect(hits.filter((r) => r.k === 'ven')).toHaveLength(1);
});
