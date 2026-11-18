// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';

const listeners: Record<string, (d: any) => void> = {};
vi.mock('@capacitor-community/speech-recognition', () => ({
  SpeechRecognition: {
    available: async () => ({ available: true }),
    checkPermissions: async () => ({ speechRecognition: 'prompt' }),
    requestPermissions: async () => ({ speechRecognition: 'granted' }),
    addListener: async (name: string, fn: (d: any) => void) => { listeners[name] = fn; return { remove: async () => { delete listeners[name]; } }; },
    start: async () => ({}),
    stop: async () => {},
  },
}));

it('🎤 in the Android app, the phone’s recognizer works like the browser’s (results as you speak, then end)', async () => {
  (window as any).Capacitor = { isNativePlatform: () => true };
  const { speechRecognizer, NativeRecognizer } = await import('@/lib/speech');
  const SR = speechRecognizer();
  expect(SR).toBe(NativeRecognizer);
  const r = new SR();
  const heard: string[] = []; let ended = 0;
  r.onresult = (e: any) => heard.push(e.results[0][0].transcript);
  r.onend = () => { ended++; };
  await r.start();
  listeners.partialResults({ matches: ['hey lofi'] });
  listeners.partialResults({ matches: ['hey lofi what is for lunch'] });
  listeners.listeningState({ status: 'stopped' });
  // as you speak, then the last phrase once more, marked final
  expect(heard).toEqual(['hey lofi', 'hey lofi what is for lunch', 'hey lofi what is for lunch']);
  expect(ended).toBe(1);
  delete (window as any).Capacitor;
});

it('a mic not allowed is reported as the browser reports it', async () => {
  vi.resetModules();
  vi.doMock('@capacitor-community/speech-recognition', () => ({ SpeechRecognition: { available: async () => ({ available: true }), checkPermissions: async () => ({ speechRecognition: 'denied' }), requestPermissions: async () => ({ speechRecognition: 'denied' }) } }));
  const { NativeRecognizer } = await import('@/lib/speech');
  const r = new NativeRecognizer(); const errs: string[] = []; let ended = 0;
  r.onerror = (e) => errs.push(e.error); r.onend = () => { ended++; };
  await r.start();
  expect(errs).toEqual(['not-allowed']); expect(ended).toBe(1);
});
