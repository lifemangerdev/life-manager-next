// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { dreamStreaks, dreamThemes, dreamsByMonth, nightsWithDream } from '@/lib/dreams';
import { ld, today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const ago = (n: number) => { const x = new Date(today() + 'T12:00'); x.setDate(x.getDate() - n); return ld(x); };
const dreams = [
  { id: 1, title: 'Flying over the sea', date: ago(0), tags: ['flying'] },
  { id: 2, title: 'Lost at school, exam tomorrow', date: ago(1), tags: ['school'] },
  { id: 3, title: 'Flying again over mountains', date: ago(2), tags: ['flying'] },
  { id: 4, title: 'School friends at a wedding', date: ago(10) },
];
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => (k === 'dream' ? dreams : []), add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🌙 dream log numbers: streaks, nights in the last 30, by month, recurring themes', () => {
  expect(dreamStreaks(dreams, today())).toEqual({ current: 3, longest: 3 });
  expect(nightsWithDream(dreams, today(), 30)).toBe(4);
  const m = dreamsByMonth(dreams, today(), 12);
  expect(m).toHaveLength(12);
  expect(m.reduce((a, [, n]) => a + n, 0)).toBeGreaterThanOrEqual(3);
  const themes = Object.fromEntries(dreamThemes(dreams));
  expect(themes.flying).toBe(2);
  expect(themes.school).toBe(2);
  expect(themes.over).toBeUndefined(); // a common word isn't a theme
});

it('📊 Lists › Sleep dream log › Analytics shows them, and a theme lists its dreams', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Dreams } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Dreams)); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Analytics/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  const t = el.textContent || '';
  expect(t).toContain('4 of 30');
  expect(t).toContain('3 days');
  expect(t).toContain('Dreams by month');
  expect(t).toContain('Recurring themes');
  await act(async () => { ([...el.querySelectorAll('.dream-themes button')].find((b) => /flying/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(el.querySelector('.dream-theme-list')!.textContent).toContain('Flying over the sea');
  expect(el.querySelector('.dream-theme-list')!.textContent).not.toContain('wedding');
});
