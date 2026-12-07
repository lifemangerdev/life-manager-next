// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const pic = { id: 'p1', type: 'link', url: 'https://example.com/gym.jpg' };
const rows: Record<string, any[]> = {
  pcat: [{ id: 1, name: 'Health' }, { id: 2, name: 'Work' }],
  schi: [{ id: 1, title: 'Gym', cat: 'Health', photo: pic, from: '06:00', to: '07:00', sub: [{ t: 'Stretch', c: 'Health' }] }],
  sch: [], hab: [], tt: [],
};
const patch = vi.fn();
const add = vi.fn((k: string, r: any) => { rows[k] = [...(rows[k] || []), r]; });
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add, del() {}, patch, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'all' }));

it('the Activity list knows each activity’s category (a sub-activity’s own, or its activity’s)', async () => {
  const { activityNamed } = await import('@/lib/activityList');
  expect(activityNamed(rows, '  gym ')).toMatchObject({ name: 'Gym', cat: 'Health', photo: pic });
  expect(activityNamed(rows, 'Stretch')!.cat).toBe('Health');
  expect(activityNamed(rows, 'Swim')).toBeUndefined();
});

it('🧩 adding an activity already in the Activity list fills its category when picked, and its photo once saved', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  const { useActivityFill } = await import('@/components/activityFill');
  const Habits = () => { const fill = useActivityFill('hab', 'name'); return h(Crud, { k: 'hab', editable: true, onChange: fill.onChange, onAdded: fill.onAdded }); };
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Habits)); });
  await act(async () => { ([...document.querySelectorAll('button')].find((b) => /Add/.test(b.textContent || '')) as HTMLElement).click(); });
  const form = document.querySelector('.modal-bg form') as HTMLFormElement;
  const name = form.elements.namedItem('name') as HTMLInputElement;
  await act(async () => {
    name.focus();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(name, 'gy');
    name.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const suggestion = [...form.querySelectorAll('[data-f="name"] [role="option"]')].find((option) => option.textContent?.includes('Gym'));
  expect(suggestion?.textContent).toContain('Activity list');
  await act(async () => { suggestion!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })); });
  expect(name.value).toBe('Gym');
  expect((form.elements.namedItem('cat') as HTMLSelectElement).value).toBe('Health');
  // 💭 Why is required for a habit
  const why = form.elements.namedItem('why') as HTMLInputElement | HTMLTextAreaElement;
  await act(async () => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(why), 'value')!.set!.call(why, 'stay fit'); why.dispatchEvent(new Event('input', { bubbles: true })); });
  await act(async () => { form.requestSubmit(); });
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  const saved = rows.hab.at(-1);
  expect(saved).toMatchObject({ name: 'Gym', cat: 'Health' });
  expect(patch.mock.calls.find((c) => c[0] === 'hab' && c[1] === saved.id)?.[2]).toMatchObject({ photo: { url: pic.url } });
});
