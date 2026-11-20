// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { C, NAV, PROB_KINDS, PROB_STATUS } from '@/lib/config';
import { isActiveProb } from '@/components/pages/lists';

it('🧱 Problems: a Lists page with Active and Past, a 🚫 No habit kind, and Personal / Work', () => {
  expect(NAV.find((n) => n.k === 'lists')!.subs.find((s) => s.k === 'prob')).toMatchObject({ t: 'Problems' });
  expect(PROB_KINDS[0]).toMatch(/No habit/);
  const names = C.prob.f.map((f) => f.n);
  expect(names).toEqual(expect.arrayContaining(['title', 'kind', 'status', 'end', 'share', 'hab']));
  expect(C.prob.f.find((f) => f.n === 'end')!.showWhen).toEqual(['status', PROB_STATUS.slice(1)]);
  expect(isActiveProb({ status: '🔴 Active' })).toBe(true);
  expect(isActiveProb({})).toBe(true);
  expect(isActiveProb({ status: '✅ Solved' })).toBe(false);
  expect(isActiveProb({ status: '🕊️ Let go' })).toBe(false);
});
