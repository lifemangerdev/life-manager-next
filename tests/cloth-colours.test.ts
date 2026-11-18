// @vitest-environment jsdom
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

const S: any = { prof: {}, clothing: {}, clothingBottom: {}, clothLinks: {} };
const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const d = days[new Date(today() + 'T12:00').getDay()], wk = Math.ceil(+today().slice(8) / 7), col = wk <= 4 ? `w${wk}` : 'def';
S.clothing[d] = { [col]: 'Dusty rose / Mauve', def: 'Dusty rose / Mauve' };
S.clothingBottom[d] = { [col]: 'Khaki / camel', def: 'Khaki / camel' };
S.clothLinks[`work/${d}:${col}`] = ['1'];
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S, list: (k: string) => (k === 'bud' ? [{ id: 1, name: 'Office trousers', cat: 'Clothing & Accessories' }] : []), add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' }) }));

it('🎨 Dusty rose / Mauve and Khaki / camel show their colour dots; 📅 Today shows each wear’s items', async () => {
  const { Clothing } = await import('@/components/pages/lists');
  const html = renderToStaticMarkup(h(Clothing));
  for (const c of ['#c99ba0', '#b784a7', '#c3b091', '#c19a6b']) expect(html).toContain(c);
  expect(html).toContain('📅 Today');
  for (const w of ['💼 Work wear', '👕 Casual wear', '👔 Formal workwear', '🏋️ Workout wear', '😴 Sleepwear', 'Skin care routine', 'Hair care routine']) expect(html).toContain(w);
  expect(html).toContain('Office trousers');
  // Today shows the colours and items without 👕 / 👖 top and bottom labels
  expect(html).not.toContain('👖'); expect(html).not.toContain('Top</small>');
});
