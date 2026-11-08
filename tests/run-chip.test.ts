// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const add = vi.fn(), setKey = vi.fn();
const store: any = { S: { prof: {}, me: { name: 'Dev' }, ttRun: { task: 'Deep work', cat: 'Work', start: new Date(Date.now() - 65_000).toISOString() } }, list: () => [], add, setKey, patch() {}, del() {} };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('the running timer shows on the right of the top strip: opens the tracker, ⏹ stops and saves', async () => {
  const { Clock } = await import('@/components/Shell');
  const onTimer = vi.fn();
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Clock, { onTimer })); });
  const chip = el.querySelector('.gb-right .runchip')!;
  expect(chip.textContent).toMatch(/Deep work.*00:01:0\d/);
  // on the right: before the clock, in the same right-hand group
  expect(chip.nextElementSibling?.className).toBe('clk');
  await act(async () => { (chip.querySelector('.runchip-open') as HTMLElement).click(); });
  expect(onTimer).toHaveBeenCalled();
  await act(async () => { (chip.querySelector('.runchip-stop') as HTMLElement).click(); });
  expect(add.mock.calls[0][0]).toBe('tt');
  expect(setKey).toHaveBeenCalledWith('ttRun', null);
  // nothing running: no chip
  store.S = { prof: {}, me: {} };
  await act(async () => { root.render(h(Clock, { onTimer })); });
  expect(el.querySelector('.runchip')).toBeNull();
  await act(async () => { root.unmount(); });
});
