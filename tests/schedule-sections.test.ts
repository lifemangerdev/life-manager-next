import { expect, it } from 'vitest';
import { C } from '@/lib/config';

it.each(['sch', 'schi'])('the %s form comes in Main, Time, Sub-activities and Other boxes, every field in one', (k) => {
  const s = C[k].sections!;
  expect(s.map(([t]) => t)).toEqual(['📝 Main', '⏱️ Time', '☑️ Sub-activities', '🗂️ Other']);
  const main = s[0][1].filter((n) => n !== 'ideal');
  expect(main.slice(0, 6)).toEqual(['title', 'share', 'biz', 'photo', 'why', 'cat']);
  expect(s[1][1].slice(0, 1)).toEqual(['rec']);
  expect(s[1][1]).toEqual(expect.arrayContaining(['from', 'to', 'minDur']));
  expect(s[2][1]).toEqual(['stepsOf', 'sub']);
  expect(s[3][1].slice(0, 2)).toEqual(['notes', '__pics']);
  const listed = s.flatMap(([, ns]) => ns);
  for (const f of C[k].f) expect(listed).toContain(f.n);
  // both ask Related to and a duration now
  expect(C[k].f.some((f) => f.n === 'share')).toBe(true);
  expect(C[k].f.some((f) => f.n === 'minDur')).toBe(true);
});

it.each(['sch', 'schi', 'scho', 'scha', 'schs', 'schos', 'schsn', 'scht'])('the %s form requires an assignee in Main', (key) => {
  const config = C[key];
  expect(config.sections?.[0][1]).toContain('deleg');
  expect(config.f.find((field) => field.n === 'deleg')).toMatchObject({
    l: 'Assigned to',
    t: 'ref',
    ref: 'con',
    many: true,
    search: true,
    opt: false,
  });
});
