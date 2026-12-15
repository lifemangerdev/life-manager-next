import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { LifeDecades, LifeUnitBars, LifeWeeksGrid } from '@/components/pages/home';

it('📊 life by decade: lived decades full, the current one part-filled, the rest ahead', () => {
  const html = renderToStaticMarkup(h(LifeDecades, { age: 35, years: 100 }));
  expect(html.match(/class="life-bar( now)?"/g)).toHaveLength(10);
  expect(html).toContain('0–10 yrs'); expect(html).toContain('90–100 yrs');
  expect(html.match(/✅ lived/g)).toHaveLength(3);
  expect(html).toContain('📍 now · 50% lived');
  expect(html.match(/>ahead</g)).toHaveLength(6);
});

it('📊 lived and left: each unit as one bar of the whole expected life', () => {
  const html = renderToStaticMarkup(h(LifeUnitBars, { rows: [['☀️ Days', 12000, 24000], ['🎂 Years', 32.9, 65.7]] }));
  expect(html).toContain('width:33.33');
  expect(html).toContain('<b>12,000</b> lived · <b>24,000</b> left');
  expect(html).toContain('<b>32.9</b> lived · <b>65.7</b> left');
});

it('🗓️ life in weeks: one cell per week, with elapsed and current weeks distinguished', () => {
  const html = renderToStaticMarkup(h(LifeWeeksGrid, { years: 2, weeksLived: 54 }));
  expect(html).toContain('Life in weeks: 54 completed weeks out of 104');
  expect(html.match(/title="Week \d+: completed"/g)).toHaveLength(54);
  expect(html.match(/title="Week \d+: in progress"/g)).toHaveLength(1);
  expect(html.match(/title="Week \d+: ahead"/g)).toHaveLength(49);
  expect(html).toContain('Week 55: in progress');
});

it('🗓️ life in weeks: separates each five-year block and aligns its age labels', () => {
  const html = renderToStaticMarkup(h(LifeWeeksGrid, { years: 11, weeksLived: 0 }));
  expect(html.match(/class="life-weeks-gap"/g)).toHaveLength(4);
  expect(html).toContain('<span>5</span>');
  expect(html).toContain('<span>10</span>');
});
