// @vitest-environment jsdom
import { expect, it } from 'vitest';

class Utter extends EventTarget { text: string; lang = ''; voice: any; rate = 1; pitch = 1; constructor(t: string) { super(); this.text = t; } }
(globalThis as any).SpeechSynthesisUtterance = Utter;
const synth = (mode: 'speak' | 'error' | 'silent') => ({ cancel() {}, getVoices: () => [], speak(u: Utter) {
  if (mode === 'error') setTimeout(() => u.dispatchEvent(new Event('error')), 10);
  if (mode === 'speak') { setTimeout(() => u.dispatchEvent(new Event('start')), 10); setTimeout(() => u.dispatchEvent(new Event('end')), 30); }
} });

it('🗣️ speak() says whether the voice worked: started, errored, never started, or none at all', async () => {
  const { speak } = await import('@/lib/speak');
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: undefined });
  expect(await speak('Call bank')).toBe(false);
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synth('speak') });
  expect(await speak('Call bank')).toBe(true);
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synth('error') });
  expect(await speak('Call bank')).toBe(false);
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synth('silent') });
  expect(await speak('Call bank')).toBe(false); // blocked: no start within a few seconds
  expect(await speak('')).toBe(false);
}, 15000);
