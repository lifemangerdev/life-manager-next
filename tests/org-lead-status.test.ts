import { expect, it } from 'vitest';
import { C, isCustOrg, isLeadOrg, leadStatus } from '@/lib/config';
import { flatOptions } from '@/components/Crud';

it('🎯 organizations: one Lead status instead of the Lead? / Customer? ticks; old ticks still count', () => {
  const f = C.ven.f.find((x) => x.n === 'lstat')!;
  expect(flatOptions(f.o!).map((o) => o.v)).toEqual(['Not a lead', 'Not contacted', 'Not reachable', 'Interested lead', 'Interested lead › Hot lead', 'Interested lead › Warm lead', 'Interested lead › Cold lead', 'Customer', 'Not interested']);
  expect(C.ven.sections![0][1]).toContain('lstat');
  expect(C.ven.sections![0][1]).not.toContain('isLead');
  expect(C.ven.f.find((x) => x.n === 'isLead')!.hide).toBe(true);
  expect(leadStatus({ isCust: true })).toBe('Customer');
  expect(leadStatus({ isLead: true })).toBe('Interested lead');
  expect(isLeadOrg({ lstat: 'Interested lead › Hot lead' })).toBe(true);
  expect(isLeadOrg({ lstat: 'Not a lead' })).toBe(false);
  expect(isLeadOrg({ lstat: 'Customer' })).toBe(false);
  expect(isCustOrg({ lstat: 'Customer' })).toBe(true);
});
