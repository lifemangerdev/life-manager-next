// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { NAV } from '@/lib/config';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const y = (() => { const d = new Date(today() + 'T12:00'); d.setDate(d.getDate() - 1); return d.toISOString().slice(0, 10); })();
const data: Record<string, any[]> = { mood: [{ id: 3, date: y, time: '20:00', mood: '😄 Great' }, { id: 1, date: today(), time: '09:00', mood: '🙂 Good', feel: ['Calm', 'Grateful'] }, { id: 2, date: today(), time: '21:00', mood: '😔 Bad', feel: ['Tired'] }] };
const added: any[] = [];
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add: (k: string, r: any) => added.push([k, r]), del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('😊 Feelings & mood: “How are you feeling?” — a tap (with a note) logs it now; hidden at work', async () => {
  expect(NAV.find((n) => n.k === 'lists')!.subs.find((s) => s.k === 'mood')).toMatchObject({ t: 'Feelings & mood', hideIn: 'work' });
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Moods } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Moods)); });
  expect([...el.querySelectorAll('.mood-face small')].map((x) => x.textContent)).toEqual(['Terrible', 'Bad', 'Okay', 'Good', 'Great']);
  const note = el.querySelector('input[aria-label="Add a note"]') as HTMLInputElement;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(note, 'Finished the project');
  await act(async () => { note.dispatchEvent(new Event('input', { bubbles: true })); });
  await act(async () => { (el.querySelector('button[aria-label="Log: Great"]') as HTMLButtonElement).click(); });
  expect(added[0]).toEqual(['mood', expect.objectContaining({ date: today(), mood: '😄 Great', notes: 'Finished the project' })]);
  // 📊 analytics
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Analytics/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(el.textContent).toContain('Usual mood');
  expect(el.textContent).toContain('Feelings you have most');
  expect(el.textContent).toContain('2 days');
  // 📈 the curve
  expect(el.querySelector('svg.mood-curve path')).toBeTruthy();
  expect(el.querySelectorAll('svg.mood-curve circle').length).toBe(2);
});

it('📓 a journal entry shows that day’s feelings, and logs one with a tap', async () => {
  added.length = 0;
  const { DayMoods } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(DayMoods, { date: today() })); });
  expect(el.textContent).toContain('🙂 Good');
  expect(el.textContent).toContain('Calm, Grateful');
  expect(el.textContent).not.toContain('😄 Great');
  await act(async () => { (el.querySelector('button[aria-label="Log: Okay"]') as HTMLButtonElement).click(); });
  expect(added[0]).toEqual(['mood', expect.objectContaining({ date: today(), mood: '😐 Okay' })]);
});

it('＋ Add with details: now’s time, the mood as faces, feelings grouped with emojis, no “What I was doing”', async () => {
  const { Moods } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Moods)); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Add with details/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  const form = document.querySelector('form') as HTMLFormElement;
  const d = new Date(), now = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  expect((form.elements.namedItem('time') as HTMLInputElement).value.slice(0, 2)).toBe(now.slice(0, 2));
  expect([...form.querySelectorAll('.pills .pill small')].map((x) => x.textContent)).toEqual(['Terrible', 'Bad', 'Okay', 'Good', 'Great']);
  expect([...form.querySelectorAll('.ms-group > b')].map((x) => x.textContent)).toEqual(['🌞 Pleasant', '🌿 Calm', '🌧️ Low', '⚡ Tense']);
  expect(form.textContent).toContain('😊 Happy');
  expect(form.textContent).not.toContain('What I was doing');
});
