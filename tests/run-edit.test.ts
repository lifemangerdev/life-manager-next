// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const start = new Date(Date.now() - 30 * 60000);
const S: any = { prof: {}, ttRun: { task: 'Reading', todoId: '', cat: 'Learning', work: '', start: start.toISOString() } };
const store: any = { S, list: () => [], add() {}, del() {}, patch() {}, setKey: (k: string, v: any) => { S[k] = v; }, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('✏️ the running time entry can be edited and keeps running', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Running } = await import('@/components/pages/timer');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Running)); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => b.textContent === '✏️ Edit') as HTMLButtonElement).click(); });
  const form = document.querySelector('form.tt-run-edit') as HTMLFormElement;
  const set = (n: string, v: string) => { const i = form.elements.namedItem(n) as HTMLInputElement; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(i, v); };
  const earlier = new Date(start.getTime() - 15 * 60000);
  const p = (n: number) => String(n).padStart(2, '0');
  set('task', 'Reading a novel');
  set('since', `${earlier.getFullYear()}-${p(earlier.getMonth() + 1)}-${p(earlier.getDate())}T${p(earlier.getHours())}:${p(earlier.getMinutes())}`);
  set('plan', '45');
  await act(async () => { form.requestSubmit(); });
  expect(S.ttRun.task).toBe('Reading a novel');
  expect(S.ttRun.plan).toBe(45);
  expect(Math.abs(new Date(S.ttRun.start).getTime() - earlier.getTime())).toBeLessThan(60000);
  expect(S.ttRun.cat).toBe('Learning');
});
