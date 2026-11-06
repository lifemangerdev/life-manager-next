import { describe, expect, it } from 'vitest';
import { blocksOf, boldParts, indentLines, isFormatted, nextMarker, toggleList } from '@/lib/richtext';

describe('notes with lists and bold', () => {
  it('reads bullet and numbered lists between paragraphs', () => {
    const it = (text: string) => ({ text, kids: [] });
    expect(blocksOf('Morning:\n- Water\n- Stretch\nThen\n1. Run\n2. Shower')).toEqual([
      { t: 'p', text: 'Morning:' }, { t: 'ul', items: [it('Water'), it('Stretch')], start: 1 },
      { t: 'p', text: 'Then' }, { t: 'ol', items: [it('Run'), it('Shower')], start: 1 },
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

describe('indented lists', () => {
  it('reads indented items as a list inside the item above', () => {
    const [list] = blocksOf('1. Warm up\n  - Neck\n  - Shoulders\n2. Run') as any;
    expect(list.t).toBe('ol');
    expect(list.items.map((x: any) => x.text)).toEqual(['Warm up', 'Run']);
    expect(list.items[0].kids[0]).toEqual({ t: 'ul', start: 1, items: [{ text: 'Neck', kids: [] }, { text: 'Shoulders', kids: [] }] });
  });
  it('Tab indents a numbered item, starting its own numbers; Shift + Tab brings it back, counting on', () => {
    const t = '1. Warm up\n2. Neck\n3. Run';
    const a = indentLines(t, 12, 12, 1);
    expect(a.text).toBe('1. Warm up\n  1. Neck\n3. Run');
    const b = indentLines(a.text, 14, 14, -1);
    expect(b.text).toBe('1. Warm up\n2. Neck\n3. Run');
    expect(nextMarker('  1. Neck')).toBe('  2. ');
  });
  it('leaves lines that are not in a list alone', () => expect(indentLines('Just text', 2, 2, 1).changed).toBe(false));
});
