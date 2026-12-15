import { readFileSync } from 'fs';
import { expect, it } from 'vitest';
import { C } from '@/lib/config';

it('🔤 a word’s 🎓 Subjects stay in the list view with details hidden', () => {
  expect(C.word.keepInfo).toEqual(['subj']);
  expect(readFileSync('app/globals.css', 'utf8')).toContain('.lines.noinfo .line-m.line-keep{display:inline-flex!important}');
  expect(readFileSync('components/Crud.tsx', 'utf8')).toContain("c.keepInfo?.includes(f.n) ? ' line-keep' : ''");
});

it('🔤 word subjects appear as chips on gallery cards', () => {
  const source = readFileSync('components/pages/lists.tsx', 'utf8');
  expect(source).toContain('WordSubjectChips');
  expect(source).toContain("galleryHide={['subj']}");
  expect(readFileSync('components/WordSubjectChips.tsx', 'utf8')).toContain('word-subject-chips');
  expect(readFileSync('app/globals.css', 'utf8')).toContain('.word-subject-chips{display:flex;flex-wrap:wrap');
});
