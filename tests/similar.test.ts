import { describe, expect, it } from 'vitest';
import { similarTo } from '@/lib/similar';

const rows = ['Psychology', 'Neuropsychology', 'Call Rahul about the invoice', 'Buy milk', 'Economics'];
const find = (t: string) => similarTo(t, rows, (r) => r);

describe('similar text', () => {
  it('puts the same text first, then text containing it', () => {
    expect(find('psychology')).toEqual(['Psychology', 'Neuropsychology']);
  });
  it('catches a typo and shared words', () => {
    expect(find('pyschology')[0]).toBe('Psychology');
    expect(find('invoice for Rahul')).toEqual(['Call Rahul about the invoice']);
  });
  it('stays quiet for short or unrelated text', () => {
    expect(find('pa')).toEqual([]);
    expect(find('holiday plans')).toEqual([]);
  });
  it('shows at most five', () => {
    expect(similarTo('item', Array.from({ length: 9 }, (_, i) => `item ${i}`), (r) => r)).toHaveLength(5);
  });
});
