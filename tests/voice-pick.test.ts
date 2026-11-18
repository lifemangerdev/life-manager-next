// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';

const voices = [
  { name: 'Samantha', lang: 'en-US', voiceURI: 'samantha' },
  { name: 'Lekha', lang: 'hi-IN', voiceURI: 'lekha' },
  { name: 'Rishi', lang: 'en-IN', voiceURI: 'rishi' },
];
const spoken: any[] = [];
(globalThis as any).SpeechSynthesisUtterance = function (this: any, text: string) { this.text = text; };
(window as any).speechSynthesis = { getVoices: () => voices, cancel() {}, speak(u: any) { spoken.push(u); u.onend?.(); }, addEventListener() {} };
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => false } }));

it('🗣️ the device’s voices are listed (Indian English, then Hindi first)', async () => {
  const { listVoices } = await import('@/lib/speak');
  const v = await listVoices();
  expect(v.map((x) => x.id)).toEqual(['rishi', 'lekha', 'samantha']);
});

it('🗣️ what’s read out uses your voice, speed and pitch', async () => {
  const { setVoicePrefs, speak } = await import('@/lib/speak');
  setVoicePrefs({ voice: 'lekha', rate: 1.3, pitch: 0.8 });
  await speak('नमस्ते');
  const u = spoken.at(-1);
  expect(u.voice.name).toBe('Lekha'); expect(u.lang).toBe('hi-IN'); expect(u.rate).toBe(1.3); expect(u.pitch).toBe(0.8);
  setVoicePrefs({});
  await speak('Hello');
  expect(spoken.at(-1).lang).toBe('en-IN'); expect(spoken.at(-1).voice).toBeUndefined();
});
