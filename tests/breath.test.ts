// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { existsSync, statSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { BREATH, breathAt, ROUND_SECS } from '@/lib/breath';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const store: any = { S: { prof: {}, me: {} }, list: () => [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('runs 4 in, 6 hold, 8 out, and starts over', () => {
  expect(ROUND_SECS).toBe(18);
  const at = (t: number) => { const x = breathAt(t); return [x.step.name, x.left, x.rounds]; };
  expect(at(0)).toEqual(['Inhale', 4, 0]);
  expect(at(3.9)).toEqual(['Inhale', 1, 0]);
  expect(at(4)).toEqual(['Hold', 6, 0]);
  expect(at(9.9)).toEqual(['Hold', 1, 0]);
  expect(at(10)).toEqual(['Exhale', 8, 0]);
  expect(at(17.9)).toEqual(['Exhale', 1, 0]);
  expect(at(18)).toEqual(['Inhale', 4, 1]);
});

it('has a real recording for Inhale and Exhale, and none for Hold', () => {
  for (const s of BREATH) if (s.sound) expect(statSync(`public${s.sound}`).size).toBeGreaterThan(10000);
  expect(BREATH.find((s) => s.name === 'Hold')!.sound).toBe('');
  expect(existsSync('public/sounds/CREDITS.txt')).toBe(true);
});

it('opens from the timer tab, full screen, and queues the sounds; Esc ends it', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const starts: number[] = [];
  const ac = { state: 'running', get currentTime() { return 1; }, destination: {}, resume: async () => {}, close: vi.fn(async () => {}), decodeAudioData: async () => ({}), createBufferSource: () => ({ connect() {}, start: (t: number) => starts.push(t) }) };
  (window as any).AudioContext = function () { return ac; };
  (globalThis as any).fetch = vi.fn(async () => ({ arrayBuffer: async () => new ArrayBuffer(8) }));
  const { TimeTracker } = await import('@/components/pages/timer');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(TimeTracker)); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Guided meditation/.test(b.textContent || '')) as HTMLElement).click(); await new Promise((r) => setTimeout(r, 50)); });
  const v = document.querySelector('.tt-breath')!;
  expect(v.textContent).toContain('Inhale');
  expect(v.querySelectorAll('button').length).toBe(1);
  expect((globalThis as any).fetch).toHaveBeenCalledTimes(2);
  expect(starts.length).toBeGreaterThanOrEqual(2);
  await act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
  expect(document.querySelector('.tt-breath')).toBeNull();
  expect(ac.close).toHaveBeenCalled();
  await act(async () => { root.unmount(); });
});
