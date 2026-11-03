// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { DEFAULT_JOURNAL_TEMPLATE, markMissed } from '@/components/pages/planner';
import { today } from '@/lib/util';

it('says Missed for a past day’s untouched word and quote, and leaves filled ones', () => {
  const blank = markMissed(DEFAULT_JOURNAL_TEMPLATE, '2020-01-01');
  expect(blank.match(/❌ Missed/g)).toHaveLength(2);
  expect(blank).not.toContain(':- meaning');
  expect(blank).toContain('What dream did I have');
  const filled = DEFAULT_JOURNAL_TEMPLATE.replace('<b>Word</b> :- meaning', '<b>Serene</b> :- calm').replace('“ ” ~ ', '“Be kind” ~ Me');
  const out = markMissed(filled, '2020-01-01');
  expect(out).not.toContain('Missed');
  expect(out).toContain('Serene');
  expect(out).toContain('Be kind');
  // only the word picked: just the quote is missed
  expect(markMissed(DEFAULT_JOURNAL_TEMPLATE.replace('<b>Word</b> :- meaning', '<b>Serene</b> :- calm'), '2020-01-01').match(/❌ Missed/g)).toHaveLength(1);
});

it('today’s are not picked yet, not missed', () => {
  const out = markMissed(DEFAULT_JOURNAL_TEMPLATE, today());
  expect(out).not.toContain('Missed');
  expect(out.match(/⏳ Not picked yet/g)).toHaveLength(2);
});
