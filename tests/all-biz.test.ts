import { expect, it } from 'vitest';
import { C, inBiz } from '@/lib/config';

it('🗂️ “Which business / job” offers All, and an item for All counts for every business and job', () => {
  for (const [k, c] of Object.entries(C)) for (const f of c.f) if (f.ref === 'biz' && f.many) expect((f.refExtra as any)(() => [])[0], `${k}.${f.n}`).toEqual(['*', '🗂️ All businesses & jobs']);
  expect(inBiz({ biz: ['*'] }, 7)).toBe(true);
  expect(inBiz({ biz: ['*'] }, 'wk:3')).toBe(true);
  expect(inBiz({ biz: ['9'] }, 7)).toBe(false);
});
