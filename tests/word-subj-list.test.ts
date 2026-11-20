import { readFileSync } from 'fs';
import { expect, it } from 'vitest';
import { C } from '@/lib/config';

it('🔤 a word’s 🎓 Subjects stay in the list view with details hidden', () => {
  expect(C.word.keepInfo).toEqual(['subj']);
  expect(readFileSync('app/globals.css', 'utf8')).toContain('.lines.noinfo .line-m.line-keep{display:inline-flex!important}');
  expect(readFileSync('components/Crud.tsx', 'utf8')).toContain("c.keepInfo?.includes(f.n) ? ' line-keep' : ''");
});
