import { describe, expect, it } from 'vitest';
import { hasStatement, PERSONAL, savedStatement, statementOf } from '@/lib/statements';

describe('vision and mission', () => {
  const S = { mission: { vision: 'Mine' }, missions: { 7: { vision: 'Shop' } } };
  it('are separate for you and each business or job', () => {
    expect(statementOf(S, PERSONAL).vision).toBe('Mine');
    expect(statementOf(S, '7').vision).toBe('Shop');
    expect(statementOf(S, 'wk:1')).toEqual({});
  });
  it('save without touching the others', () => {
    expect(savedStatement(S, PERSONAL, { vision: 'New' })).toEqual(['mission', { vision: 'New' }]);
    expect(savedStatement(S, 'wk:1', { mission: 'Job' })).toEqual(['missions', { 7: { vision: 'Shop' }, 'wk:1': { mission: 'Job' } }]);
  });
  it('know when one is empty', () => {
    expect(hasStatement({ vision: '  ' })).toBe(false);
    expect(hasStatement({ mission: 'x' })).toBe(true);
  });
});
