import { expect, it } from 'vitest';
import { C } from '@/lib/config';

it('🏢 adding a vendor asks Office visited? (and when, once ticked)', () => {
  const v = C.ven.f.find((f) => f.n === 'offVis')!;
  expect(v).toMatchObject({ t: 'checkbox', l: 'Office visited?', filter: true });
  expect(C.ven.f.find((f) => f.n === 'offVisOn')).toMatchObject({ t: 'date', showWhen: ['offVis', ['on']] });
  expect(C.ven.sections![0][1]).toEqual(expect.arrayContaining(['offVis', 'offVisOn']));
});
