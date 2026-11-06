import { describe, expect, it } from 'vitest';
import { blocksOf, boldParts, isFormatted, nextMarker, toggleList } from '@/lib/richtext';

describe('notes with lists and bold', () => {
  it('reads bullet and numbered lists between paragraphs', () => {
    expect(blocksOf('Morning:\n- Water\n- Stretch\nThen\n1. Run\n2. Shower')).toEqual([
      { t: 'p', text: 'Morning:' }, { t: 'ul', items: ['Water', 'Stretch'], start: 1 },
      { t: 'p', text: 'Then' }, { t: 'ol', items: ['Run', 'Shower'], start: 1 },
    ]);
    expect(isFormatted('just text')).toBe(false);
    expect(isFormatted('a **b**')).toBe(true);
    expect(boldParts('a **b** c')).toEqual([['a ', false], ['b', true], [' c', false]]);
  });
  it('continues a list on Enter', () => {
    expect(nextMarker('- Water')).toBe('- ');
    expect(nextMarker('3. Run')).toBe('4. ');
    expect(nextMarker('plain')).toBe('');
  });
  it('turns lines into a list and back', () => {
    const r = toggleList('Water\nStretch', 0, 13, 'ol');
    expect(r.text).toBe('1. Water\n2. Stretch');
    expect(toggleList(r.text, 0, r.text.length, 'ol').text).toBe('Water\nStretch');
    expect(toggleList('1. Water', 0, 8, 'ul').text).toBe('- Water');
  });
});
