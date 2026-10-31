import { describe, expect, it } from 'vitest';
import { guessPos, posFor } from '@/lib/wordpos';

describe('part of speech', () => {
  it('is worked out from the word', () => {
    expect(guessPos('capitalism')).toBe('Noun');
    expect(guessPos('mitigate')).toBe('Verb');
    expect(guessPos('frugal')).toBe('Adjective');
    expect(guessPos('swiftly')).toBe('Adverb');
    expect(guessPos('Supply chain')).toBe('Noun');
    expect(guessPos('power dynamic')).toBe('Noun');
    expect(guessPos('Subsidized housing')).toBe('Noun');
    expect(guessPos('backward-looking')).toBe('Adjective');
    expect(guessPos('Ramp (company)')).toBe('Noun');
    expect(guessPos('Kick the bucket')).toBe('Phrase / Idiom');
    expect(guessPos('https://example.com/a')).toBe('Other');
    expect(guessPos('A much longer sentence than any word would ever be.')).toBe('Phrase / Idiom');
  });
  it('covers every row', async () => {
    const m = await posFor([{ id: 1, word: 'frugal' }, { id: 2, word: 'run' }]);
    expect(m.get(1)).toBe('Adjective');
    expect(m.size).toBe(2);
  });
});
