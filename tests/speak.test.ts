import { describe, expect, it } from 'vitest';
import { spokenFor } from '@/lib/speak';

describe('reminders read out loud', () => {
  const t = (s: string) => (s === '09:00' ? '9:00 AM' : s);
  it('says what starts, when and how soon', () => {
    expect(spokenFor({ name: 'Gym', from: '09:00' }, 2, t)).toBe('Gym, starts at 9:00 AM, in 2 minutes.');
    expect(spokenFor({ name: 'Gym', from: '09:00' }, 1, t)).toBe('Gym, starts at 9:00 AM, in 1 minute.');
    expect(spokenFor({ name: 'Gym', from: '09:00' }, 0, t)).toBe('Gym, starting now.');
  });
  it("says the timer's time is up", () => expect(spokenFor({ name: 'Reading', from: '', up: true }, 2, t)).toBe("Time's up: Reading."));
});

describe('reminders say your name', () => {
  it('starts with your first name, when it is set', async () => {
    const { firstName, withName } = await import('@/lib/speak');
    expect(firstName({ name: 'Dev Garg' })).toBe('Dev');
    expect(firstName({})).toBe('');
    expect(withName('Gym, starting now.', 'Dev')).toBe('Dev, Gym, starting now.');
    expect(withName('Gym, starting now.', '')).toBe('Gym, starting now.');
  });
});
