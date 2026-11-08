import { expect, test } from 'vitest';
import { C } from '@/lib/config';

test('the course form comes in Main, More info, Time and Other boxes, every field in one', () => {
  expect(C.crs.sections).toEqual([
    ['📝 Main', ['title', 'url', 'photo', 'parent']],
    ['ℹ️ More info', ['inst', 'plat', 'lang', 'price', 'skills']],
    ['⏱️ Time', ['dur', 'start', 'done', 'status', 'due']],
    ['🗂️ Other', ['cert', 'notes', '__pics']],
  ]);
  const listed = C.crs.sections!.flatMap(([, ns]) => ns);
  for (const f of C.crs.f) expect(listed).toContain(f.n);
});
