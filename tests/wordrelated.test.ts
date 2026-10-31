import { describe, expect, it } from 'vitest';
import { wordsContaining } from '@/lib/wordrelated';

const rows = [{ id: 1, word: 'Psychology' }, { id: 2, word: 'Neuropsychology' }, { id: 3, word: 'Positive psychology' }, { id: 4, word: 'Psychology NIOS book' }, { id: 5, word: 'Economics' }, { id: 6, word: 'Sports psychology', arch: true }];
const names = (w: string) => wordsContaining(w, rows).map((r) => r.word);

describe('words containing a word', () => {
  it('finds them inside other words and phrases, capitals aside, leaving out itself and archived ones', () => {
    expect(names('psychology')).toEqual(['Psychology NIOS book', 'Neuropsychology', 'Positive psychology']);
  });
  it('ignores what is in brackets', () => {
    expect(names('Psychology (subject)')).toEqual(['Psychology', 'Psychology NIOS book', 'Neuropsychology', 'Positive psychology']);
  });
  it('finds nothing for a blank or one letter', () => {
    expect(names('')).toEqual([]);
    expect(names('p')).toEqual([]);
  });
});
