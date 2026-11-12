import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { LifeDecades, LifeUnitBars } from '@/components/pages/home';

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
