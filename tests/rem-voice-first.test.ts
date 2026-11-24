// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const store: any = { S: { prof: {} }, list: () => [], add() {}, patch() {}, setKey() {} };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
// 🗣️ whether the voice works this time
let voiceWorks = true;
const spoken: string[] = [];
vi.mock('@/lib/speak', async (o) => ({ ...(await o<any>()), speak: vi.fn(async (t: string) => { spoken.push(t); return voiceWorks; }), stopSpeaking: async () => {}, unlockSpeech: () => () => {} }));

// 🔊 counts the alarm starting
let rings = 0;
class FakeAudio {
  sampleRate = 8000; currentTime = 0; destination = {};
  createBuffer(_c: number, n: number) { const d = new Float32Array(n); return { getChannelData: () => d }; }
  createGain() { return { gain: { value: 1, setTargetAtTime() {} }, connect: (x: any) => x }; }
  createBufferSource() { return { loop: false, buffer: null, connect: (x: any) => x, start: () => { rings++; }, stop() {} }; }
  resume() { return Promise.resolve(); }
}
(window as any).AudioContext = FakeAudio;

const at = (t: string) => new Date(`2026-11-01T${t}:00`);
beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(at('10:00')); localStorage.clear(); rings = 0; spoken.length = 0; });
afterEach(() => { vi.useRealTimers(); });

const show = async (prof: any) => {
  const { Reminders } = await import('@/components/Reminders');
  store.S = { prof };
  store.list = (k: string) => (k === 'todo' ? [{ id: 1, text: 'Call bank', due: '2026-11-01', from: '10:01', status: 'Not started' }] : []);
  const el = document.createElement('div');
  const root = createRoot(el);
  await act(async () => { root.render(h(Reminders)); });
  await act(async () => { await new Promise((r) => setTimeout(r, 1500)); }); // it's read out after a moment
  return { el, done: () => act(async () => root.unmount()) };
};

it('🗣️ a reminder that is read out does not ring its sound while the voice works', async () => {
  voiceWorks = true;
  const { el, done } = await show({});
  expect(el.textContent).toContain('Call bank');
  expect(spoken.length).toBeGreaterThan(0);
  expect(rings).toBe(0);
  await done();
});

it('🔊 it rings when the voice does not work, or when reading out is off', async () => {
  voiceWorks = false;
  const a = await show({});
  expect(spoken.length).toBeGreaterThan(0);
  expect(rings).toBe(1);
  await a.done();
  localStorage.clear(); rings = 0; voiceWorks = true;
  const b = await show({ remSpeak: 'off' });
  expect(rings).toBe(1);
  await b.done();
});
