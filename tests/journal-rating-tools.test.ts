// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C, inScope } from '@/lib/config';
import { applyToSchedules } from '@/lib/activityList';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  jr: [{ id: 1, date: '2026-11-02', html: '<p>a</p>', rate: 8 }, { id: 2, date: '2026-11-03', html: '<p>b</p>', rate: 4 }, { id: 3, date: '2026-11-09', html: '<p>c</p>', rate: 9 }],
  mood: [{ id: 9, date: '2026-11-02', mood: '😄 Great' }],
  room: [{ id: 5, name: 'Kitchen', plc: 7 }], plc: [{ id: 7, title: 'Home' }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('⭐ rate a day 1 – 10; Journal › Analytics shows the average, best and hardest days', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { DayRating, JournalAnalytics } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  const set = vi.fn();
  await act(async () => { createRoot(el).render(h(DayRating, { value: 7, onChange: set })); });
  expect(el.querySelectorAll('.dr').length).toBe(10);
  expect(el.querySelectorAll('.dr.on').length).toBe(7);
  await act(async () => { (el.querySelector('button[aria-label="9 out of 10"]') as HTMLButtonElement).click(); });
  expect(set).toHaveBeenCalledWith(9);
  const el2 = document.createElement('div'); document.body.append(el2);
  await act(async () => { createRoot(el2).render(h(JournalAnalytics)); });
  expect(el2.textContent).toContain('7/10'); // (8 + 4 + 9) / 3
  expect(el2.textContent).toContain('3 days rated');
  expect(el2.textContent).toContain('Best days');
  expect(el2.textContent).toContain('Day rating by mood that day');
});

it('↔ 🔠 notes and journal keep alignment and text size', async () => {
  const { cleanHtml, TOOLBAR } = await import('@/components/pages/planner');
  expect(TOOLBAR.map((t) => t[2])).toEqual(expect.arrayContaining(['Align left', 'Align center', 'Align right', 'Bigger text', 'Smaller text']));
  const out = cleanHtml('<p style="text-align: center; color: red">Hi <font size="5">big</font> <font size="3">normal</font></p><h3 align="right">R</h3>');
  expect(out).toBe('<p style="text-align:center">Hi <span class="ts-xl">big</span> normal</p><h3 style="text-align:right">R</h3>');
});

it('👤 / 💼 videos, movies, documentaries, podcasts and blogs follow the switch', () => {
  for (const k of ['video', 'mv', 'dcm', 'pod', 'blog']) {
    expect(inScope(C[k], { title: 'x' }, 'work'), k).toBe(false);
    expect(inScope(C[k], { title: 'x', share: 'Work' }, 'life'), k).toBe(false);
    expect(inScope(C[k], { title: 'x', share: 'Work' }, 'work'), k).toBe(true);
  }
});

it('🧩 Activity list: a life area set once goes to the activity everywhere', () => {
  const out = applyToSchedules({ sch: [{ id: 1, title: 'Cook', cat: 'Home' }, { id: 2, title: 'Evening', cat: 'Self', sub: [{ t: 'Cook' }] }] }, 'cook', { name: 'Cook', mins: null, photo: null, cat: 'Health' }, () => null, null);
  expect(out.sch[0].cat).toBe('Health');
  expect(out.sch[1].sub[0].c).toBe('Health');
});

it('🛏️ budget’s Related to place offers rooms too', () => {
  const f = C.bud.f.find((x) => x.n === 'plc')!;
  expect((f.refExtra as any)((k: string) => data[k] || [])).toEqual([['room:5', '🛏️ Kitchen · Home']]);
});

it('reads journal entries in a clean view with photos and previous/next navigation', async () => {
  const { Journal } = await import('@/components/pages/planner');
  const original = data.jr;
  data.jr = [
    { id: 1, date: '2026-11-02', text: 'An older plain-text entry' },
    { id: 2, date: '2026-11-03', html: '<p><strong>Most recent entry</strong></p>', photo: { url: 'https://example.com/entry.jpg' } },
  ];
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const click = async (button: HTMLButtonElement) => act(async () => button.click());
  const dialog = () => host.querySelector<HTMLElement>('.fullv')!;
  try {
    await act(async () => root.render(h(Journal)));
    await click([...host.querySelectorAll('button')].find((button) => button.textContent?.includes('Reading mode'))!);
    expect(dialog().querySelector('.journal-reading-content strong')?.textContent).toBe('Most recent entry');
    expect(dialog().querySelector('.journal-photos img')?.getAttribute('src')).toBe('https://example.com/entry.jpg');
    expect(dialog().querySelector('[aria-label="Rate this day"]')).toBeNull();
    expect(dialog().textContent).not.toContain('✏️ Edit');
    await click(dialog().querySelector<HTMLButtonElement>('[aria-label="Previous"]')!);
    expect(dialog().querySelector('.journal-reading-content')?.textContent).toBe('An older plain-text entry');
    await click(dialog().querySelector<HTMLButtonElement>('[aria-label="Next"]')!);
    expect(dialog().querySelector('.journal-reading-content')?.textContent).toBe('Most recent entry');
    await click(dialog().querySelector<HTMLButtonElement>('.jr-reading-toggle')!);
    expect(dialog().querySelector('[aria-label="Rate this day"]')).toBeTruthy();
    expect(dialog().textContent).toContain('✏️ Edit');
  } finally {
    await act(async () => root.unmount());
    host.remove();
    data.jr = original;
  }
});
