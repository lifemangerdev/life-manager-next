// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const add = vi.fn(), setKey = vi.fn();
const store: any = { S: { prof: {}, me: { name: 'Dev' }, ttRun: { task: 'Deep work', cat: 'Work', start: new Date(Date.now() - 65_000).toISOString() } }, list: () => [], add, setKey, patch() {}, del() {} };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('the running timer and the time show in the top strip (beside Up next): opens the tracker, ⏹ stops and saves', async () => {
  const { TimeAndTimer } = await import('@/components/Shell');
  const onTimer = vi.fn();
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(TimeAndTimer, { onTimer })); });
  const chip = el.querySelector('.runchip')!;
  expect(chip.textContent).toMatch(/Deep work.*00:01:0\d/);
  // then the time
  // then 🔒 (the lock screen) and the time
  expect(chip.nextElementSibling?.className).toBe('lock-btn');
  expect(chip.nextElementSibling?.nextElementSibling?.className).toBe('clk');
  await act(async () => { (chip.querySelector('.runchip-open') as HTMLElement).click(); });
  expect(onTimer).toHaveBeenCalled();
  await act(async () => { (chip.querySelector('.runchip-stop') as HTMLElement).click(); });
  expect(add.mock.calls[0][0]).toBe('tt');
  expect(setKey).toHaveBeenCalledWith('ttRun', null);
  // nothing running: no chip
  store.S = { prof: {}, me: {} };
  await act(async () => { root.render(h(TimeAndTimer, { onTimer })); });
  expect(el.querySelector('.runchip')).toBeNull();
  await act(async () => { root.unmount(); });
});

it('the top strip holds Now / Up next and, on its right, what it is given', async () => {
  const { NowNext } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(NowNext, { onOpen() {}, right: h('span', { className: 'here' }, '12:00') })); });
  const bar = el.querySelector('.nownext-bar')!;
  expect(bar.querySelector('button.nownext')?.textContent).toMatch(/Up next/);
  expect(bar.querySelector('.nownext-right .here')).toBeTruthy();
  // not inside the Up next button (no button in a button)
  expect(bar.querySelector('button.nownext .here')).toBeNull();
  await act(async () => { root.unmount(); });
});
