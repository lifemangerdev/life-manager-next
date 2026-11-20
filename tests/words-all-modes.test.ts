import { expect, it } from 'vitest';
import { C, inScope } from '@/lib/config';
import { readFileSync } from 'fs';

it('🔤 Words are one list in every mode, like an encyclopedia', () => {
  const work = { id: 1, word: 'EBITDA', area: 'Work' }, life = { id: 2, word: 'Serendipity', area: 'Health' };
  for (const s of ['life', 'work', 'all'] as const) { expect(inScope(C.word, work, s)).toBe(true); expect(inScope(C.word, life, s)).toBe(true); }
});
it('❤️ Health Connect can be connected from ⚙️ Settings too', () => {
  expect(readFileSync('components/pages/settings.tsx', 'utf8')).toContain('<HealthConnectCard />');
  expect(readFileSync('components/HealthConnectTab.tsx', 'utf8')).toContain('Health Connect › App permissions › Fit');
});
it('🔤 Words open A → Z', () => {
  expect(C.word.defSort).toBe('az');
  expect(readFileSync('components/Crud.tsx', 'utf8')).toContain("useState(c.defSort || 'default')");
});
