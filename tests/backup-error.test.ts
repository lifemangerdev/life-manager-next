import { describe, expect, it } from 'vitest';
import { backupError } from '@/lib/backup';

describe('why a backup failed', () => {
  it('says it in plain words', () => {
    expect(backupError(new Error('Unlock your encrypted data first.'))).toMatch(/locked/);
    expect(backupError({ message: 'canceling statement due to statement timeout', code: '57014' })).toMatch(/too long/);
    expect(backupError(new TypeError('Failed to fetch'))).toBe('no internet connection');
    expect(backupError(new Error('Something odd'))).toBe('Something odd');
    expect(backupError(undefined)).toBe('unknown error');
  });
});
