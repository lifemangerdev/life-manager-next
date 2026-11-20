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
