// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { daysAgo, today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { tt: [
  { id: 1, date: today(), task: 'Emails', cat: 'Work', start: '09:07', end: '09:52', mins: 45 },
  { id: 2, date: today(), task: 'Call', cat: 'Work', start: '09:30', end: '09:40', mins: 10 },
  { id: 3, date: today(), task: 'Reading', cat: 'Learning', start: '11:00', end: '11:25', mins: 25 },
  { id: 4, date: today(), task: 'Walk', mins: 20 },
  { id: 5, date: daysAgo(1), task: 'Yesterday thing', start: '20:00', end: '21:15' },
] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('dayBlocks: exact minutes, overlaps side by side', async () => {
  const { dayBlocks } = await import('@/components/pages/timer');
  const { blocks, lanes } = dayBlocks(data.tt, today());
  expect(blocks.map((b) => [b.r.task, b.s, b.e, b.lane])).toEqual([['Emails', 547, 592, 0], ['Call', 570, 580, 1], ['Reading', 660, 685, 0]]);
  expect(lanes).toBe(2);
});

it('⏱️ Time Tracker › 📅 Today and ⏪ Yesterday show time spent to the minute', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { TimeTracker } = await import('@/components/pages/timer');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(TimeTracker)); });
  const tab = (t: string) => [...el.querySelectorAll('.sub button')].find((b) => b.textContent === t) as HTMLButtonElement;
  await act(async () => { tab('📅 Today').click(); });
  expect(el.querySelectorAll('.tday-b').length).toBe(3);
  expect(el.textContent).toContain('1h 40m'); // 45 + 10 + 25 + 20
  expect(el.textContent).toContain('untracked · 1h 8m'); // 9:52 → 11:00
  expect(el.textContent).toContain('no start time');
  await act(async () => { tab('⏪ Yesterday').click(); });
  expect(el.textContent).toContain('Yesterday thing');
  expect(el.textContent).toContain('1h 15m');
});

it('📓 the journal’s ⏳ How I spent my day: that day’s timeline, nothing on a day with no entries', async () => {
  const { DaySpent } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(DaySpent, { date: daysAgo(1) })); });
  expect(el.textContent).toContain('How I spent my day');
  expect(el.querySelectorAll('.tday-b').length).toBe(1);
  expect(el.textContent).not.toContain('Entry by entry');
  const el2 = document.createElement('div'); document.body.append(el2);
  await act(async () => { createRoot(el2).render(h(DaySpent, { date: '2020-01-01' })); });
  expect(el2.textContent).toBe('');
});

it('📓 the template’s 😊 How I felt today? and ⏳ How I spent my day? sections get that day’s moods and timeline', async () => {
  const { addMoods, addSpent, hasSection } = await import('@/components/pages/planner');
  const html = '<h3>😊 How I felt today?</h3><p></p><h3>⏳ How I spent my day?</h3><p></p><h3>🙏 Grateful for</h3><p>Family</p>';
  const moods = [{ id: 1, date: today(), time: '10:00', mood: '🙂 Good', feel: ['Calm'] }, { id: 2, date: daysAgo(3), mood: '😢 Terrible' }];
  const out = addSpent(addMoods(html, today(), moods), today(), data.tt);
  const box = document.createElement('div'); box.innerHTML = out;
  const [felt, spent, grat] = [...box.querySelectorAll('h3')];
  expect(felt.nextElementSibling?.textContent).toContain('🙂 Good');
  expect(out).not.toContain('Terrible');
  expect(spent.nextElementSibling?.textContent).toContain('1h 40m tracked');
  expect(box.querySelectorAll('.tday-b').length).toBe(3);
  expect(grat.nextElementSibling?.textContent).toBe('Family');
  expect(hasSection(html, /how i felt/i)).toBe(true);
  expect(hasSection('<h3>Notes</h3>', /how i felt/i)).toBe(false);
});

it('💼 Work mode: no Journal', async () => {
  const { NAV } = await import('@/lib/config');
  expect(NAV.find((n) => n.k === 'jr')?.scope).toBe('life');
});

it('🫂 the template’s Whom I met today? lists the contacts first met that day', async () => {
  const { addMet } = await import('@/components/pages/planner');
  const html = '<h3>🫂 Whom I met today?</h3><p></p><h3>Notes</h3><p>x</p>';
  const cons = [{ id: 1, name: 'Asha', met: today(), rel: ['Friend'], metAt: 7 }, { id: 2, name: 'Raj', metOnline: today() }, { id: 3, name: 'Old', met: daysAgo(9) }];
  const box = document.createElement('div'); box.innerHTML = addMet(html, today(), cons, [{ id: 7, title: 'Cafe' }]);
  const t = box.querySelector('h3')!.nextElementSibling!.textContent!;
  expect(t).toContain('Asha (Friend) ~ met in person · 📍 Cafe');
  expect(t).toContain('Raj ~ met online');
  expect(t).not.toContain('Old');
  const box2 = document.createElement('div'); box2.innerHTML = addMet(html, '2020-01-01', cons, []);
  expect(box2.textContent).toContain('No one new');
});

it('📓 sections written as bold lines or plain questions (not headings) are filled too', async () => {
  const { addMoods, addSpent, addHabits, hasSection } = await import('@/components/pages/planner');
  const html = '<p><b>🔥 Habit tracker status?</b></p><p><br></p><p><b>⏳ How I spent my day?</b></p><p><br></p><p>😊 How I felt today?</p><p><br></p><p>Dinner was great</p>';
  const out = addMoods(addSpent(addHabits(html, today(), [{ id: 1, name: 'Walk', rec: 'Daily' }]), today(), data.tt), today(), [{ id: 1, date: today(), time: '10:00', mood: '🙂 Good' }]);
  const box = document.createElement('div'); box.innerHTML = out;
  const ps = [...box.children];
  const after = (re: RegExp) => ps[ps.findIndex((x) => re.test(x.textContent || '')) + 1];
  expect(after(/Habit tracker status/)!.textContent).toMatch(/of \d+ done|No habits due/);
  expect(after(/How I spent my day/)!.textContent).toContain('1h 40m tracked');
  expect(after(/How I felt today/)!.textContent).toContain('🙂 Good');
  expect(box.textContent).toContain('Dinner was great');
  expect(hasSection(html, /how i felt/i)).toBe(true);
});

it('⏱️ Time Logger is one page in the sidebar; 📱 App usage is a tab in it', async () => {
  const { NAV } = await import('@/lib/config');
  expect(NAV.find((n) => n.k === 'timer')!.subs).toEqual([{ k: 'x', t: 'Time Logger' }]);
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { TimeTracker } = await import('@/components/pages/timer');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(TimeTracker)); });
  const tabs = [...el.querySelectorAll('.sub button')].map((b) => b.textContent);
  expect(tabs).toEqual(expect.arrayContaining(['Time Logger', '📱 App usage']));
});

it('🫂 Whom I met today: "Name (designation) ~ met in person / online"', async () => {
  const { addMet } = await import('@/components/pages/planner');
  const html = '<h3>🫂 Whom I met today?</h3><p><br></p>';
  const out = addMet(html, '2026-11-20', [{ id: 1, name: 'Deepak', desig: ['Designer'], rel: ['Friend'], met: '2026-11-20' }, { id: 2, name: 'Satya Kumari', metOnline: '2026-11-20' }], []);
  const txt = out.replace(/<[^>]+>/g, '');
  expect(txt).toContain('Deepak (Designer) ~ met in person');
  expect(txt).toContain('Satya Kumari ~ met online');
});
