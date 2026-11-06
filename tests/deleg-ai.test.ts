import { describe, expect, it } from 'vitest';
import { delegExtras, delegName } from '@/lib/config';

describe('delegating to apps and devices', () => {
  const data: Record<string, any[]> = {
    con: [{ id: 1, name: 'Ravi' }], ven: [{ id: 2, name: 'Urban Company' }],
    sw: [{ id: 3, name: 'ChatGPT' }], bud: [{ id: 4, name: 'Robot vacuum', kind: 'Goods' }, { id: 5, name: 'Maid', kind: 'Service' }, { id: 6, name: 'Old phone', arch: true }],
  };
  const list = (k: string) => data[k] || [];
  it('names each kind', () => {
    expect(delegName(list, '1')).toBe('Ravi');
    expect(delegName(list, 'ven:2')).toBe('🏪 Urban Company');
    expect(delegName(list, 'sw:3')).toBe('💻 ChatGPT');
    expect(delegName(list, 'bud:4')).toBe('📦 Robot vacuum');
  });
  it('offers vendors, software and devices you own (not services or archived items)', () => {
    expect(delegExtras(list).map(([v]) => v)).toEqual(['ven:2', 'sw:3', 'bud:4']);
  });
});
