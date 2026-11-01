import { describe, expect, it } from 'vitest';
import { guessArea, guessSubjects } from '@/lib/guessarea';

const areas = ['Work', 'Physical Fitness', 'Diet', 'Spirituality', 'Sleep', 'Study', 'Personal', 'Family', 'Chores', 'Hobby', 'Other'];
describe('life area from a word', () => {
  it('uses an area named in it', () => { expect(guessArea('Sleep debt', areas)).toBe('Sleep'); });
  it('uses common words', () => {
    expect(guessArea('Protein folding', areas)).toBe('Diet');
    expect(guessArea('Ramp (company)', areas)).toBe('Work');
    expect(guessArea('Kali Puja (Sanatan Dharma)', areas)).toBe('Spirituality');
    expect(guessArea('Kegel exercise', areas)).toBe('Physical Fitness');
  });
  it('prefers how you filed similar words', () => {
    expect(guessArea('Food photography', areas, [{ word: 'Food styling', area: 'Hobby' }])).toBe('Hobby');
    expect(guessArea('Ramp up', areas, [{ word: 'Ramp test', area: 'Physical Fitness' }])).toBe('Physical Fitness');
  });
  it('suggests nothing when unsure, or an area you no longer have', () => {
    expect(guessArea('frugal', areas)).toBe('');
    expect(guessArea('Protein', ['Work'])).toBe('');
  });
});

describe('subjects from a word', () => {
  const known = ['Psychology', 'Marketing', 'Economics', 'Science', 'Business', 'Astronomy'];
  it('uses a subject named in it, and common words', () => {
    expect(guessSubjects('Positive psychology', known)).toEqual(['Psychology']);
    expect(guessSubjects('Cognitive bias', known)).toEqual(['Psychology']);
    expect(guessSubjects('Remarketing', known)).toEqual(['Marketing']);
    expect(guessSubjects('Ramp (company)', known)).toEqual(['Business']);
  });
  it('prefers how you filed similar words, up to three', () => {
    expect(guessSubjects('Cognitive load', known, [{ word: 'Cognitive science', subj: ['Astronomy'] }])[0]).toBe('Astronomy');
    expect(guessSubjects('Psychology of marketing economics science', known)).toHaveLength(3);
  });
  it('only suggests subjects you have', () => { expect(guessSubjects('Ramp (company)', ['Psychology'])).toEqual([]); });
  it('suggests nothing when unsure', () => { expect(guessSubjects('frugal', known)).toEqual([]); });
});
