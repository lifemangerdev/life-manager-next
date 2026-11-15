import { expect, test } from 'vitest';
import { C } from '@/lib/config';

test('the video form comes in Main, More info and Other boxes, every field in one', () => {
  expect(C.video.sections).toEqual([
    ['📝 Main', ['title', 'photo', 'url']],
    ['ℹ️ More info', ['share', 'biz', 'creator', 'lang', 'plat', 'crs', 'prio', 'dur', 'status', 'due']],
    ['🗂️ Other', ['__pics', 'notes', 'tags']],
  ]);
  const listed = C.video.sections!.flatMap(([, ns]) => ns);
  for (const f of C.video.f) expect(listed).toContain(f.n);
});
