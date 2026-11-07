import { describe, expect, it } from 'vitest';
import { phoneKey } from '@/components/Crud';

describe('a phone number is saved once', () => {
  it('compares numbers by their last 10 digits', () => {
    expect(phoneKey('9250696969')).toBe(phoneKey('+91 92506 96969'));
    expect(phoneKey('092506-96969')).toBe('9250696969');
    expect(phoneKey('9250696968')).not.toBe(phoneKey('9250696969'));
    expect(phoneKey('')).toBe('');
  });
});
