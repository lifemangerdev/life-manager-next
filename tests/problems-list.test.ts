// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { C, NAV, PROB_STATUS } from '@/lib/config';
import { isActiveProb } from '@/components/pages/lists';

it('🧱 Problems: a Lists page with Active and Past, a life area, a photo, and Personal / Work', () => {
  expect(NAV.find((n) => n.k === 'lists')!.subs.find((s) => s.k === 'prob')).toMatchObject({ t: 'Problems' });
  expect(PROB_STATUS).toEqual(['🔴 Active', '✅ Solved']);
  const names = C.prob.f.map((f) => f.n);
  expect(names).toEqual(expect.arrayContaining(['title', 'area', 'photo', 'status', 'end', 'share']));
  expect(C.prob.sections![0][1]).toEqual(['title', 'impact', 'area', 'status', 'sev', 'since', 'end']);
  expect(C.prob.f.find((f) => f.n === 'impact')).toMatchObject({ l: 'Why it’s a problem?', opt: true, para: true });
  expect(C.prob.f.find((f) => f.n === 'area')).toMatchObject({ l: 'Life area', t: 'select' });
  expect(C.prob.f.find((f) => f.n === 'kind')).toMatchObject({ noShow: true });
  expect(C.prob.f.find((f) => f.n === 'sev')).toMatchObject({ opt: true, o: ['Low', 'Medium', 'High'] });
  expect(C.prob.f.find((f) => f.n === 'photo')).toMatchObject({ t: 'file', img: true });
  expect(C.prob.f.find((f) => f.n === 'end')!.showWhen).toEqual(['status', PROB_STATUS.slice(1)]);
  expect(isActiveProb({ status: '🔴 Active' })).toBe(true);
  expect(isActiveProb({})).toBe(true);
  expect(isActiveProb({ status: '✅ Solved' })).toBe(false);
  expect(isActiveProb({ status: '🕊️ Let go' })).toBe(false);
});
