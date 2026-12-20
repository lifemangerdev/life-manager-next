import { expect, it } from 'vitest';
import { readFileSync } from 'fs';

it('lazy header controls cannot suspend the whole shell or the page', () => {
  const shell = readFileSync('components/Shell.tsx', 'utf8');
  expect(shell).toMatch(
    /\{\/\* These are lazy[\s\S]*?\*\/\}\s*<Suspense fallback=\{null\}>[\s\S]*?<ShareView[\s\S]*?<CastButton[\s\S]*?<ExportMenu[\s\S]*?<\/Suspense>/,
  );
});
