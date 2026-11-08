import { expect, it } from 'vitest';
import { alsoIn, linkSteps } from '@/lib/stepLinks';

let n = 0;
const id = () => `L${++n}`;
const morning = (sub: any[], edited = '2026-11-08T07:00:00Z') => ({ id: 1, title: 'Morning routine', sub, edited });
const evening = (sub: any[], edited = '2026-11-08T06:00:00Z') => ({ id: 2, title: 'Evening routine', sub, edited });
const photo = { id: 'p1', url: 'https://img/brush.png' };

it('the same sub-activity in two activities is linked, and the newer one\'s photo and duration go to the other', () => {
  const r = linkSteps({ sch: [morning([{ t: 'Toothbrushing', m: 3, p: photo }, { t: 'Bath' }]), evening([{ t: 'toothbrushing ' }])], schi: [] }, null, id)!;
  const [m, e] = r.sch;
  expect(m.sub[0].ln).toBeTruthy();
  expect(e.sub[0]).toMatchObject({ ln: m.sub[0].ln, t: 'Toothbrushing', m: 3, p: photo });
  expect(m.sub[1].ln).toBeUndefined(); // in one place only
});

it('changing one changes the others: name, photo and duration — not ticks; across Current and Ideal', () => {
  const before = { sch: [morning([{ t: 'Toothbrushing', m: 3, ln: 'A' }])], schi: [{ id: 9, title: 'Night', sub: [{ t: 'Toothbrushing', m: 3, ln: 'A', d: true }] }] };
  // renamed and lengthened in the morning one (an older edit time than Night's: what changed wins, not the newest)
  const now = { sch: [morning([{ t: 'Brush teeth', m: 5, p: photo, ln: 'A' }], '2026-11-01T00:00:00Z')], schi: [{ ...before.schi[0], edited: '2026-11-08T09:00:00Z' }] };
  const r = linkSteps(now, before, id)!;
  expect(r.sch).toBeUndefined();
  expect(r.schi[0].sub[0]).toEqual({ t: 'Brush teeth', m: 5, p: photo, ln: 'A', d: true });
  // in step: nothing more to do
  expect(linkSteps({ ...now, ...r }, { ...now, ...r }, id)).toBeNull();
});

it('a removed photo is removed everywhere', () => {
  const before = { sch: [morning([{ t: 'Floss', p: photo, ln: 'B' }]), evening([{ t: 'Floss', p: photo, ln: 'B' }])], schi: [] };
  const now = { sch: [morning([{ t: 'Floss', ln: 'B' }]), before.sch[1]], schi: [] };
  const r = linkSteps(now, before, id)!;
  expect(r.sch[1].sub[0]).toEqual({ t: 'Floss', ln: 'B' });
});

it('one added later with the same name joins and takes the photo and duration (it doesn\'t wipe them)', () => {
  const lists = { sch: [morning([{ t: 'Floss', p: photo, m: 2, ln: 'B' }], '2026-11-01T00:00:00Z'), evening([{ t: 'Floss', p: photo, m: 2, ln: 'B' }], '2026-11-01T00:00:00Z'), { id: 3, title: 'Lunch', sub: [{ t: 'Floss' }], edited: '2026-11-08T12:00:00Z' }], schi: [] };
  const r = linkSteps(lists, lists, id)!;
  expect(r.sch[2].sub[0]).toEqual({ t: 'Floss', p: photo, m: 2, ln: 'B' });
  expect(r.sch[0].sub[0]).toEqual({ t: 'Floss', p: photo, m: 2, ln: 'B' });
  expect(alsoIn('B', r.sch[0], { ...lists, ...r })).toEqual(['Evening routine', 'Lunch']);
});
