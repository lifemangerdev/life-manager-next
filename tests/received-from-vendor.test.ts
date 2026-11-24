import { expect, it } from 'vitest';
import { C, receivedFromName, VEN_FROM_OPTS } from '@/lib/config';
import { refExtras } from '@/components/Crud';

const data: Record<string, any[]> = { con: [{ id: 1, name: 'Ravi' }], ven: [{ id: 7, name: 'Acme Pvt Ltd' }, { id: 8, name: 'Old Co', arch: true }] };
const list = (k: string) => data[k] || [];

it('💰 Money In › Received from offers organizations / vendors beside contacts', () => {
  const f = C.inc.f.find((x) => x.n === 'con')!;
  expect(f).toMatchObject({ t: 'ref', ref: 'con', l: 'Received from' });
  expect(refExtras(f, list)).toEqual([['ven:7', '🏪 Acme Pvt Ltd']]);
  expect(VEN_FROM_OPTS(list)).toHaveLength(1);
});

it('👤 who money came from, by name: a contact or an organization', () => {
  expect(receivedFromName(list, 1)).toBe('Ravi');
  expect(receivedFromName(list, 'ven:7')).toBe('Acme Pvt Ltd');
  expect(receivedFromName(list, '')).toBe('');
  expect(receivedFromName(list, 'ven:99')).toBe('');
});
