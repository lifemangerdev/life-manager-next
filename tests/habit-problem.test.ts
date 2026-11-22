import { expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { C } from '@/lib/config';

it('🧱 a habit asks “Is it a problem also?” (not which problem it tackles); ticked, it goes to Problems', () => {
  expect(C.hab.f.some((x) => x.n === 'prob')).toBe(false);
  expect(C.hab.f.find((x) => x.n === 'isProb')).toMatchObject({ t: 'checkbox', l: 'Is it a problem also?' });
  expect(C.hab.sections![0][1]).toContain('isProb');
  expect(C.prob.f.find((x) => x.n === 'fromHab')).toMatchObject({ hide: true });
  const src = readFileSync('components/pages/planner.tsx', 'utf8');
  expect(src).toContain("add('prob', { id: Date.now() + 5, title: h.name, ...(h.cat ? { area: h.cat } : {}), status: PROB_STATUS[0]");
  expect(src).toMatch(/onAdded=\{\(r\) => \{[^}]*problemFollow\(r\)/);
  expect(src).toMatch(/onEdited=\{\(_, r\) => \{[^}]*problemFollow\(r\)/);
});
