// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => { vi.unstubAllGlobals(); });

it('📺 with casting voice on, a reminder is spoken by a sound the page plays (so it reaches a cast screen)', async () => {
  const { setCloudVoice, speak } = await import('@/lib/speak');
  const fetchMock = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ audioContent: 'QUJD' }) }));
  vi.stubGlobal('fetch', fetchMock);
  const played: string[] = [];
  class FakeAudio { src: string; onended: any; onerror: any; constructor(s: string) { this.src = s; } play() { played.push(this.src); setTimeout(() => this.onended?.(), 0); return Promise.resolve(); } pause() {} }
  vi.stubGlobal('Audio', FakeAudio as any);
  const synth = { speak: vi.fn(), cancel: vi.fn() };
  vi.stubGlobal('speechSynthesis', synth);
  setCloudVoice('KEY');
  await speak('Gym, starting now.');
  expect(String((fetchMock.mock.calls[0] as any)[0])).toContain('texttospeech.googleapis.com');
  expect(played).toEqual(['data:audio/mpeg;base64,QUJD']);
  expect(synth.speak).not.toHaveBeenCalled();
  setCloudVoice('');
});

it('falls back to the computer’s voice when Google can’t speak it', async () => {
  const { setCloudVoice, speak } = await import('@/lib/speak');
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 403, json: async () => ({ error: { message: 'API not enabled' } }) })));
  const synth = { speak: vi.fn((u: any) => setTimeout(() => u.onend?.(), 0)), cancel: vi.fn() };
  vi.stubGlobal('speechSynthesis', synth);
  vi.stubGlobal('SpeechSynthesisUtterance', class { text: string; lang = ''; onend: any; onerror: any; constructor(t: string) { this.text = t; } } as any);
  setCloudVoice('KEY');
  await speak('Read, starting now.');
  expect(synth.speak).toHaveBeenCalled();
  setCloudVoice('');
});
