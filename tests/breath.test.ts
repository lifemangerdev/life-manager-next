// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { existsSync, statSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { BREATH, breathAt, medLeft, OM, ROUND_SECS } from '@/lib/breath';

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
  const ac = { state: 'running', get currentTime() { return 1; }, destination: {}, resume: async () => {}, close: vi.fn(async () => {}), decodeAudioData: async () => ({}), createGain: () => ({ connect() {}, gain: { setValueAtTime() {}, linearRampToValueAtTime() {} } }), createBufferSource: () => ({ connect() {}, start: (t: number) => starts.push(t) }) };
  (window as any).AudioContext = function () { return ac; };
  (globalThis as any).fetch = vi.fn(async () => ({ arrayBuffer: async () => new ArrayBuffer(8) }));
  const { TimeTracker } = await import('@/components/pages/timer');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(TimeTracker)); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Breath meditation/.test(b.textContent || '')) as HTMLElement).click(); await new Promise((r) => setTimeout(r, 50)); });
  const v = document.querySelector('.tt-breath')!;
  expect(v.textContent).toContain('Inhale');
  expect(v.querySelectorAll('button').length).toBe(1);
  expect((globalThis as any).fetch).toHaveBeenCalledTimes(3);
  expect(starts.length).toBeGreaterThanOrEqual(2);
  await act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
  await act(async () => { ([...document.querySelectorAll('.tt-breath-ask button')].find((b) => b.textContent === 'Yes, exit') as HTMLElement).click(); });
  expect(document.querySelector('.tt-breath')).toBeNull();
  expect(ac.close).toHaveBeenCalled();
  await act(async () => { root.unmount(); });
});

it('ends with the bell when the timer does, saving a timer started for it', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const starts: any[] = [];
  const ac = { get currentTime() { return 1; }, destination: {}, resume: async () => {}, close: vi.fn(async () => {}), decodeAudioData: async () => ({ duration: 0.05 }), createGain: () => ({ connect() {}, gain: { setValueAtTime() {}, linearRampToValueAtTime() {} } }), createBufferSource: () => ({ connect() {}, start: (t: any) => starts.push(t) }) };
  (window as any).AudioContext = function () { return ac; };
  (globalThis as any).fetch = vi.fn(async () => ({ arrayBuffer: async () => new ArrayBuffer(8) }));
  const { TimeTracker, RUN_KEY } = await import('@/components/pages/timer');
  const { breathSession } = await import('@/lib/breath');
  const add = vi.fn();
  store.add = add;
  store.setKey = (k: string, v: any) => { store.S = { ...store.S, [k]: v }; };
  store.S = { prof: {}, me: {}, [RUN_KEY]: { task: '🧘 Breath meditation', cat: 'Other', plan: 1, med: true, start: new Date(Date.now() - 59600).toISOString() } };
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(TimeTracker)); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Breath meditation until the timer ends/.test(b.textContent || '')) as HTMLElement).click(); await new Promise((r) => setTimeout(r, 40)); });
  expect(breathSession.on).toBe(true);
  const before = starts.length;
  await act(async () => { await new Promise((r) => setTimeout(r, 700)); });
  expect(document.querySelector('.tt-breath')!.textContent).toContain('Time’s up');
  expect(starts.length).toBe(before + 1);
  expect(add.mock.calls[0][0]).toBe('tt');
  expect(store.S[RUN_KEY]).toBeNull();
  await act(async () => { await new Promise((r) => setTimeout(r, 1200)); });
  expect(document.querySelector('.tt-breath')).toBeNull();
  expect(breathSession.on).toBe(false);
  await act(async () => { root.unmount(); });
});

for (const [how, leave] of [
  ['✕', async () => { (document.querySelector('.tt-focus-x') as HTMLElement).click(); }],
  ['Esc', async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); }],
  ['leaving full screen', async () => { document.dispatchEvent(new Event('fullscreenchange')); }],
] as [string, () => Promise<void>][]) it(`${how} stops the timer tied to the session, and saves its time`, async () => {
  const { TimeTracker, RUN_KEY } = await import('@/components/pages/timer');
  const add = vi.fn();
  store.add = add;
  store.setKey = (k: string, v: any) => { store.S = { ...store.S, [k]: v }; };
  store.S = { prof: {}, me: {}, [RUN_KEY]: { task: 'Calm', cat: 'Other', plan: 10, start: new Date().toISOString() } };
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(TimeTracker)); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Breath meditation until/.test(b.textContent || '')) as HTMLElement).click(); });
  expect(document.querySelector('.tt-breath')).toBeTruthy();
  await act(leave);
  // it asks first; the session and timer carry on until you say yes
  expect(document.querySelector('.tt-breath-ask')!.textContent).toContain('Are you sure you want to exit?');
  expect(store.S[RUN_KEY]).toBeTruthy();
  await act(async () => { ([...document.querySelectorAll('.tt-breath-ask button')].find((b) => b.textContent === 'Keep going') as HTMLElement).click(); });
  expect(document.querySelector('.tt-breath-ask')).toBeNull();
  expect(document.querySelector('.tt-breath')).toBeTruthy();
  await act(leave);
  await act(async () => { ([...document.querySelectorAll('.tt-breath-ask button')].find((b) => b.textContent === 'Yes, exit') as HTMLElement).click(); });
  expect(document.querySelector('.tt-breath')).toBeNull();
  expect(store.S[RUN_KEY]).toBeNull();
  expect(add.mock.calls[0][1]).toMatchObject({ task: 'Calm' });
  await act(async () => { root.unmount(); });
});

it('a timer with no set length keeps running after a session', async () => {
  const { TimeTracker, RUN_KEY } = await import('@/components/pages/timer');
  store.setKey = (k: string, v: any) => { store.S = { ...store.S, [k]: v }; };
  const run = { task: 'Open', cat: 'Other', start: new Date().toISOString() };
  store.S = { prof: {}, me: {}, [RUN_KEY]: run };
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(TimeTracker)); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Breath meditation/.test(b.textContent || '')) as HTMLElement).click(); });
  await act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
  await act(async () => { ([...document.querySelectorAll('.tt-breath-ask button')].find((b) => b.textContent === 'Yes, exit') as HTMLElement).click(); });
  expect(store.S[RUN_KEY]).toBe(run);
  await act(async () => { root.unmount(); });
});

it('a session timer left going by a reload on this device stops when the page opens', async () => {
  const { TimeTracker, RUN_KEY } = await import('@/components/pages/timer');
  const start = new Date().toISOString();
  localStorage.setItem('lifemgr-med-here', start);
  store.setKey = (k: string, v: any) => { store.S = { ...store.S, [k]: v }; };
  store.S = { prof: {}, me: {}, [RUN_KEY]: { task: '🧘 Breath meditation', cat: 'Other', plan: 5, med: true, start } };
  const root = createRoot(document.createElement('div'));
  await act(async () => { root.render(h(TimeTracker)); });
  expect(store.S[RUN_KEY]).toBeNull();
  await act(async () => { root.unmount(); });
});

it('Om meditation sits beside it, loops one recorded chant, and asks before exit', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  expect(statSync('public/sounds/om.m4a').size).toBeGreaterThan(10000);
  expect(breathAt(0, OM).step.name).toBe('ॐ');
  expect(breathAt(12, OM).rounds).toBe(1);
  const starts: number[] = [];
  const ac = { get currentTime() { return 1; }, destination: {}, resume: async () => {}, close: vi.fn(async () => {}), decodeAudioData: async () => ({ duration: 9.9 }), createGain: () => ({ connect() {}, gain: { setValueAtTime() {}, linearRampToValueAtTime() {} } }), createBufferSource: () => ({ connect() {}, start: (t: number) => starts.push(t) }) };
  (window as any).AudioContext = function () { return ac; };
  const fetchIt = vi.fn(async (_: string) => ({ arrayBuffer: async () => new ArrayBuffer(8) }));
  (globalThis as any).fetch = fetchIt;
  const { TimeTracker, RUN_KEY } = await import('@/components/pages/timer');
  store.setKey = (k: string, v: any) => { store.S = { ...store.S, [k]: v }; };
  store.S = { prof: {}, me: {} };
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(TimeTracker)); });
  expect(el.textContent).toContain('Breath meditation');
  expect(el.textContent).not.toContain('Guided');
  const box = el.querySelector('.tt-med input') as HTMLInputElement;
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  await act(async () => { set.call(box, '5'); box.dispatchEvent(new Event('input', { bubbles: true })); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Om meditation/.test(b.textContent || '')) as HTMLElement).click(); await new Promise((r) => setTimeout(r, 50)); });
  expect(document.querySelector('.tt-om')!.textContent).toContain('ॐ');
  expect(fetchIt.mock.calls.map(([u]) => u)).toContain('/sounds/om.m4a');
  expect(fetchIt.mock.calls.map(([u]) => u)).not.toContain('/sounds/inhale.m4a');
  expect(starts.length).toBeGreaterThan(0);
  expect(store.S[RUN_KEY]).toMatchObject({ task: '🕉️ Om meditation', plan: 5, med: true });
  await act(async () => { (document.querySelector('.tt-focus-x') as HTMLElement).click(); });
  expect(document.querySelector('.tt-breath-ask')!.textContent).toContain('Are you sure');
  await act(async () => { ([...document.querySelectorAll('.tt-breath-ask button')].find((b) => b.textContent === 'Yes, exit') as HTMLElement).click(); });
  expect(store.S[RUN_KEY]).toBeNull();
  await act(async () => { root.unmount(); });
});

it('counts rounds and time left', async () => {
  expect(medLeft(300000, 0)).toEqual({ rounds: 17, time: '5:00' });
  expect(medLeft(300000, 0, OM)).toEqual({ rounds: 25, time: '5:00' });
  expect(medLeft(18000, 0)).toEqual({ rounds: 1, time: '0:18' });
  expect(medLeft(19000, 0)).toEqual({ rounds: 2, time: '0:19' });
  expect(medLeft(3725000, 0).time).toBe('1:02:05');
  expect(medLeft(0, 5000)).toEqual({ rounds: 0, time: '0:00' });
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { TimeTracker, RUN_KEY } = await import('@/components/pages/timer');
  store.setKey = (k: string, v: any) => { store.S = { ...store.S, [k]: v }; };
  store.S = { prof: {}, me: {}, [RUN_KEY]: { task: 'x', cat: 'Other', plan: 5, start: new Date().toISOString() } };
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(TimeTracker)); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Breath meditation/.test(b.textContent || '')) as HTMLElement).click(); });
  expect(document.querySelector('.tt-breath-r')!.textContent).toMatch(/1[67] rounds left · (5:00|4:5\d) left/);
  await act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
  await act(async () => { ([...document.querySelectorAll('.tt-breath-ask button')].find((b) => b.textContent === 'Yes, exit') as HTMLElement).click(); });
  await act(async () => { root.unmount(); });
});

it('Silent meditation plays nothing but the bell, and shows only time', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const starts: any[] = [];
  const ac = { get currentTime() { return 1; }, destination: {}, resume: async () => {}, close: vi.fn(async () => {}), decodeAudioData: async () => ({ duration: 0.05 }), createGain: () => ({ connect() {}, gain: { setValueAtTime() {}, linearRampToValueAtTime() {} } }), createBufferSource: () => ({ connect() {}, start: (t: any) => starts.push(t) }) };
  (window as any).AudioContext = function () { return ac; };
  const fetchIt = vi.fn(async (_: string) => ({ arrayBuffer: async () => new ArrayBuffer(8) }));
  (globalThis as any).fetch = fetchIt;
  const { TimeTracker, RUN_KEY } = await import('@/components/pages/timer');
  store.setKey = (k: string, v: any) => { store.S = { ...store.S, [k]: v }; };
  store.S = { prof: {}, me: {}, [RUN_KEY]: { task: 'x', cat: 'Other', plan: 1, start: new Date(Date.now() - 59500).toISOString() } };
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(TimeTracker)); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Silent meditation/.test(b.textContent || '')) as HTMLElement).click(); await new Promise((r) => setTimeout(r, 40)); });
  expect(document.querySelector('.tt-breath')!.textContent).toContain('Silence');
  expect(document.querySelector('.tt-breath-r')!.textContent).toMatch(/^0:0\d left$/);
  expect(fetchIt.mock.calls.map(([u]) => u)).toEqual(['/sounds/bell.m4a']);
  expect(starts).toEqual([]);
  await act(async () => { await new Promise((r) => setTimeout(r, 800)); });
  expect(starts.length).toBe(1);
  await act(async () => { await new Promise((r) => setTimeout(r, 1200)); root.unmount(); });
});

it('rings for Silent Meditation after a render at the deadline even if the bell file fails', async () => {
  const { TimeTracker, RUN_KEY } = await import('@/components/pages/timer');
  const now = new Date('2026-12-06T10:00:00Z');
  const run = { task: '🤫 Silent meditation', cat: 'Other', plan: 1, med: true, start: now.toISOString() };
  const ring = vi.fn();
  const gain = { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} };
  const ac = {
    currentTime: 1, destination: {}, resume: async () => {}, close: async () => {},
    createGain: () => ({ gain, connect() {} }),
    createOscillator: () => ({ frequency: { value: 0 }, connect: () => ({ connect() {} }), start: ring, stop() {} }),
  };
  vi.stubGlobal('AudioContext', function () { return ac; });
  vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('Bell file unavailable'); }));
  vi.useFakeTimers();
  vi.setSystemTime(now);
  const add = vi.fn();
  store.add = add;
  store.setKey = (key: string, value: any) => { store.S = { ...store.S, [key]: value }; };
  localStorage.setItem('lifemgr-med-here', run.start);
  store.S = { prof: {}, me: {}, [RUN_KEY]: run };
  const el = document.body.appendChild(document.createElement('div'));
  const root = createRoot(el);
  try {
    await act(async () => root.render(h(TimeTracker)));
    expect(store.S[RUN_KEY]).toEqual(run);
    await act(async () => {
      [...el.querySelectorAll('button')].find((button) => button.textContent?.includes('Silent meditation until the timer ends'))!.click();
    });
    expect(ring).not.toHaveBeenCalled();
    vi.setSystemTime(now.getTime() + 60_000);
    await act(async () => root.render(h(TimeTracker)));
    await act(async () => vi.advanceTimersByTimeAsync(200));
    expect(document.querySelector('.tt-breath')?.textContent).toContain('Time’s up');
    expect(ring).toHaveBeenCalledTimes(3);
    expect(add).toHaveBeenCalledTimes(1);
    expect(store.S[RUN_KEY]).toBeNull();
  } finally {
    await act(async () => root.unmount());
    el.remove();
    localStorage.removeItem('lifemgr-med-here');
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});
