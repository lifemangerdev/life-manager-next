// @vitest-environment jsdom
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { MiniMarkdown } from '@/components/MiniMarkdown';

const ANSWER = `Based on your schedule and meal plan for **Wednesday** (around 12:30 PM):

### 🍛 **Lunch** *(Scheduled: 12:30 PM – 1:00 PM)*
* **Palak Paneer**
* **Mix Veg**
* **Roti**
* **Rice**

---

### Other Wednesday Meals for Reference:
* **Mid-morning drink:** Orange Juice
* **Pre-workout / Afternoon snack:** Peanut butter banana sandwich
* **Night:** Haldi Ashwagandha almond milk`;

it('📝 an Ask answer’s Markdown shows formatted: headings, bold, lists, dividers (no stray * or #)', () => {
  const html = renderToStaticMarkup(h(MiniMarkdown, { text: ANSWER }));
  expect(html).toContain('<strong>Wednesday</strong>');
  expect(html).toMatch(/<h5 class="md-h">🍛 <strong>Lunch<\/strong> <em>\(Scheduled: 12:30 PM – 1:00 PM\)<\/em><\/h5>/);
  expect((html.match(/<li>/g) || []).length).toBe(7);
  expect(html).toContain('<hr/>');
  expect(html).toContain('<li><strong>Mid-morning drink:</strong> Orange Juice</li>');
  const visible = html.replace(/<[^>]+>/g, '');
  expect(visible).not.toMatch(/\*\*|###|^\* /m);
});

it('tables, numbered lists, code and links; nothing becomes raw HTML', () => {
  const html = renderToStaticMarkup(h(MiniMarkdown, { text: '| Day | Spent |\n|---|---|\n| Mon | ₹200 |\n\n1. One\n2. Two\n   - sub\n\nRun `npm` see [docs](https://example.com) <script>alert(1)</script>' }));
  expect(html).toContain('<th>Day</th>'); expect(html).toContain('<td>₹200</td>');
  expect(html).toMatch(/<ol><li>One<\/li><li>Two<ul><li>sub<\/li><\/ul><\/li><\/ol>/);
  expect(html).toContain('<code>npm</code>');
  expect(html).toContain('<a href="https://example.com" target="_blank" rel="noopener noreferrer">docs</a>');
  expect(html).not.toContain('<script>'); expect(html).toContain('&lt;script&gt;');
});
