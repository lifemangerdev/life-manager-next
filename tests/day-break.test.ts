import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

const meals = [
  { id: 3, date: '2026-11-07', meal: 'Lunch', food: ['Dal'], pro: 31, share: 'Personal' },
  { id: 2, date: '2026-11-07', meal: 'Breakfast', food: ['Poha'], pro: 32, share: 'Personal' },
  { id: 1, date: '2026-11-06', meal: 'Dinner', food: ['Rice'], pro: 33, share: 'Personal' },
];
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => (k === 'meal' ? meals : []), add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

describe('food logger', () => {
  it('draws a line where a new day starts, and leaves the macros off', async () => {
    const { Crud } = await import('@/components/Crud');
    const html = renderToString(h(Crud as any, { k: 'meal', empty: '', dayBreak: 'date', hideCols: ['carb', 'pro', 'fib', 'fat'] }));
    expect((html.match(/class="brk /g) || []).length + (html.match(/ brk"/g) || []).length + (html.match(/line brk/g) || []).length).toBe(1);
    expect(html).not.toContain('Protein');
  });
});
