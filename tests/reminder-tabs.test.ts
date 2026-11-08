// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const store: any = { S: { prof: {} }, list: () => [], add() {}, patch() {}, setKey() {} };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
const at = (t: string) => new Date(`2026-11-01T${t}:00`);
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(at('10:00')); localStorage.clear(); });
afterEach(() => { vi.useRealTimers(); store.S = { prof: {} }; });

const mount = async () => {
  const { Reminders } = await import('@/components/Reminders');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Reminders)); });
  return { el, root, Reminders };
};

it('a reminder closed in another tab closes here too', async () => {
  store.list = (k: string) => (k === 'hab' ? [{ id: 7, name: 'Meditate', from: '10:01', rec: 'Daily', cat: 'Health', log: {} }] : []);
  const { el, root } = await mount();
  expect(el.textContent).toContain('Meditate');
  const { CLOSED_KEY } = await import('@/components/Reminders');
  // what the other tab writes when its ✕ / Start timer closes it
  await act(async () => { window.dispatchEvent(new StorageEvent('storage', { key: CLOSED_KEY, newValue: JSON.stringify({ key: '10:01|meditate', at: Date.now() }) })); });
  expect(el.textContent).not.toContain('Meditate');
  await act(async () => { root.unmount(); });
});

it('closing one here tells the other tabs', async () => {
  store.list = (k: string) => (k === 'hab' ? [{ id: 7, name: 'Meditate', from: '10:01', rec: 'Daily', cat: 'Health', log: {} }] : []);
  const { el, root } = await mount();
  const x = el.querySelector('button.x') as HTMLElement;
  await act(async () => { x.click(); });
  const { CLOSED_KEY } = await import('@/components/Reminders');
  expect(JSON.parse(localStorage.getItem(CLOSED_KEY) || '{}').key).toBe('10:01|meditate');
  await act(async () => { root.unmount(); });
});

it("a timer stopped elsewhere takes its time's-up pop-up with it", async () => {
  store.list = () => [];
  store.S = { prof: {}, ttRun: { task: 'Deep work', start: at('09:00').toISOString(), plan: 30 } };
  const { el, root, Reminders } = await mount();
  expect(el.textContent).toContain('Deep work');
  store.S = { prof: {} }; // stopped in the other tab
  await act(async () => { root.render(h(Reminders)); });
  expect(el.textContent).not.toContain('Deep work');
  await act(async () => { root.unmount(); });
});
