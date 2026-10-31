import { describe, expect, it } from 'vitest';
import { splitLinks } from '@/lib/links';

describe('links in text', () => {
  it('are found, without the punctuation after them', () => {
    expect(splitLinks('see https://a.com/x, then (www.b.in).')).toEqual([
      { text: 'see ' }, { text: 'https://a.com/x', href: 'https://a.com/x' }, { text: ', then (' }, { text: 'www.b.in', href: 'https://www.b.in' }, { text: ').' },
    ]);
    expect(splitLinks('https://a.com/w_(x)')[0].text).toBe('https://a.com/w_(x)');
  });
  it('leave plain text alone', () => {
    expect(splitLinks('just words. e.g. this')).toEqual([{ text: 'just words. e.g. this' }]);
    expect(splitLinks('')).toEqual([]);
  });
});
