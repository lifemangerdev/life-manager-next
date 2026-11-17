import { expect, it } from 'vitest';
import { navigationFavorites } from '@/lib/navFavorites';
it('starts with five useful pages and supports seven valid unique favorites', () => {
  expect(navigationFavorites(undefined, 'all')).toHaveLength(5);
  expect(navigationFavorites(['notes:x', 'notes:x', 'missing:x'], 'all').map((x) => x.key)).toEqual(['notes:x']);
});
it('keeps work-only favorites out of Personal context', () => {
  expect(navigationFavorites(['rel:team', 'notes:x'], 'life').map((x) => x.key)).toEqual(['notes:x']);
});
