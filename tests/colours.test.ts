import { describe, expect, it } from 'vitest';
import { colourCss } from '@/lib/colours';

describe('colour swatches', () => {
  it('know the usual colour names, whatever their case', () => {
    expect(colourCss('Navy blue')).toBe('#1f2a5a');
    expect(colourCss(' black ')).toBe('#111111');
    expect(colourCss('Multicolour')).toContain('gradient');
  });
  it('take a colour code, and show nothing for names that aren’t colours', () => {
    expect(colourCss('#FF8800')).toBe('#ff8800');
    expect(colourCss('')).toBe('');
  });
});
