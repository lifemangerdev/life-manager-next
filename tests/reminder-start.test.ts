// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const setKey = vi.fn(), add = vi.fn();
const store: any = { S: { prof: {} }, list: () => [], add, patch() {}, setKey };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
const at = (t: string) => new Date(`2026-11-01T${t}:00`);
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(at('10:00')); localStorage.clear(); });
afterEach(() => { vi.useRealTimers(); });

it('a reminder offers ▶ Start timer: it times that habit and the pop-up goes', async () => {
  const { Reminders } = await import('@/components/Reminders');
  store.list = (k: string) => (k === 'hab' ? [{ id: 7, name: 'Meditate', from: '10:01', rec: 'Daily', cat: 'Health', log: {} }] : []);
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Reminders)); });
  expect(el.textContent).toContain('Meditate');
  expect(el.textContent).not.toMatch(/\bOpen\b/);
  const start = [...el.querySelectorAll('button')].find((b) => /Start timer/.test(b.textContent || '')) as HTMLElement;
  await act(async () => { start.click(); });
  const run = setKey.mock.calls.find(([k]) => k === 'ttRun')?.[1];
  expect(run).toMatchObject({ task: 'Meditate', todoId: 'hab:7' });
  expect(el.textContent).not.toContain('Meditate');
});
