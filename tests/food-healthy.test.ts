import { expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { C } from '@/lib/config';

it('🥦 adding a dish and logging a meal both ask Healthy or Unhealthy', () => {
  for (const k of ['dish', 'meal']) {
    const f = C[k].f.find((x) => x.n === 'health')!;
    expect(f.t).toBe('select');
    expect(f.o).toEqual(['🟢 Healthy', '🔴 Unhealthy']);
    expect(f.pills && !f.opt).toBe(true);
  }
  expect(C.dish.sections![0][1]).toContain('health');
  // the Food logger picks it from the meal's dishes (any unhealthy one makes it unhealthy)
  expect(readFileSync('components/pages/health.tsx', 'utf8')).toContain("hs.includes('🔴 Unhealthy') ? '🔴 Unhealthy'");
});
