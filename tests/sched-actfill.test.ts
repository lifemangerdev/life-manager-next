// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const photo = { id: 'p1', name: 'meal.jpg', type: 'link', url: 'https://example.com/meal.jpg' };
const data: Record<string, any[]> = {
  schs: [{ id: 3, title: 'Pre-workout meal', from: '05:30', to: '05:45', rec: 'Daily', cat: 'Health', photo, notes: 'Banana + coffee' }],
  schos: [],
  con: [{ id: 601, name: 'Ravi Sharma' }],
  ven: Array.from({ length: 35 }, (_, i) => ({ id: i + 1, name: `Vendor ${i + 1}` })),
  pcat: [{ id: 1, name: 'Sleep' }, { id: 2, name: 'Health' }, { id: 3, name: 'Work' }],
};
const added: any[] = [];
const patch = vi.fn((k: string, id: any, ch: any) => { const r = (data[k] || []).find((x) => x.id === id); if (r) Object.assign(r, ch); });
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add: (k: string, r: any) => { (data[k] ||= []).push(r); added.push(r); }, del() {}, patch, setKey(k: string, v: any) { store.S[k] = v; }, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/autoimage', () => ({ findImage: async () => 'https://example.com/web.jpg' }));

it('🧩 picking an Activity list activity in night owl (self-dependent) brings its category, notes and photo', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-sched-day', 'owlself'); localStorage.setItem('lifemgr-schi-mode', 'list');
  const { ScheduleIdeal } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(ScheduleIdeal)); });
  const addBtn = [...el.querySelectorAll('button')].find((b) => /^＋|Add/.test((b.textContent || '').trim())) as HTMLButtonElement;
  if (!el.querySelector('form input[name=title]')) await act(async () => { addBtn.click(); });
  const form = el.querySelector('form input[name=title]')!.closest('form') as HTMLFormElement;
  const title = form.querySelector('input[name=title]') as HTMLInputElement;
  await act(async () => { title.focus(); });
  const opt = [...el.querySelectorAll('.sug-list li')].find((li) => /Pre-workout meal/.test(li.textContent || '')) as HTMLElement;
  expect(opt).toBeTruthy();
  await act(async () => { opt.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); });
  await act(async () => { await new Promise((r) => setTimeout(r, 10)); });
  expect((form.elements.namedItem('cat') as HTMLInputElement).value).toBe('Health');
  expect((form.elements.namedItem('notes') as HTMLInputElement).value).toBe('Banana + coffee');
  (form.querySelector('input[name=from]') as HTMLInputElement).value = '10:00';
  (form.querySelector('input[name=to]') as HTMLInputElement).value = '10:15';
  await act(async () => { form.requestSubmit(); });
  expect(added).toHaveLength(0);
  await act(async () => form.querySelector<HTMLInputElement>('[aria-label="Search Assigned to"]')!.focus());
  const options = form.querySelectorAll('[role="option"]');
  expect(options[0]?.textContent).toBe('Ravi Sharma');
  await act(async () => options[0]!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
  await act(async () => { form.requestSubmit(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
  const row = data.schos.find((r) => r.title === 'Pre-workout meal');
  expect(row).toBeTruthy();
  expect(row.cat).toBe('Health');
  expect(row.deleg).toEqual(['601']);
  expect(row.photo?.url).toBe('https://example.com/meal.jpg');
});
