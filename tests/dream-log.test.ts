// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { C, NAV } from '@/lib/config';
import { addDreams, DEFAULT_JOURNAL_TEMPLATE } from '@/components/pages/planner';

it('🌙 Sleep dream log: a personal list whose dreams fill that morning’s journal section', () => {
  expect(C.dream.sections).toEqual([['📝 Main', ['title', 'date']], ['🗂️ Other', ['tags', 'notes']]]);
  expect(C.dream.f.some((f) => f.t === 'file')).toBe(false); // no photos
  expect(NAV.find((n) => n.k === 'lists')!.subs.find((s) => s.k === 'dream')).toMatchObject({ t: 'Sleep dream log', hideIn: 'work' });
  const dreams = [{ id: 1, date: '2026-11-20', title: 'Flying over the sea', kind: '😊 Pleasant', desc: 'Warm wind' }, { id: 2, date: '2026-11-19', title: 'Old school' }];
  const out = addDreams(DEFAULT_JOURNAL_TEMPLATE, '2026-11-20', dreams);
  const after = out.split('What dream did I have last night?')[1].split('<h3>')[0];
  expect(after).toContain('Flying over the sea');
  expect(after).toContain('Warm wind');
  expect(out).not.toContain('Old school');
  // nothing logged: what was typed there stays
  const typed = '<h3>💭 What dream did I have last night?</h3><p>A cat</p>';
  expect(addDreams(typed, '2026-11-21', dreams)).toBe(typed);
});

it('marks the empty dream section Missed starting the next day and replaces it when a dream is logged', () => {
  const entry = '<h3>💭 What dream did I have last night?</h3><p><br></p><h3>Other notes</h3><p>Keep this</p>';
  const day = '2026-11-20';
  expect(addDreams(entry, day, [], day)).toBe(entry);
  expect(addDreams(entry, day, [], '2026-11-21')).toBe(
    '<h3>💭 What dream did I have last night?</h3><p class="jr-missed">❌ Missed</p><h3>Other notes</h3><p>Keep this</p>',
  );
  const logged = addDreams(entry, day, [{ date: day, title: 'Flying over the sea' }], '2026-11-21');
  expect(logged).toContain('Flying over the sea');
  expect(logged).not.toContain('Missed');
});
