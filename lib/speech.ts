/**
 * 🎤 Speech to text, the same way everywhere: the browser's own SpeechRecognition (Chrome, Edge…), or, in the Android
 * app (whose built-in browser has none), the phone's speech recognizer through the speech-recognition plugin, wrapped to
 * look like the browser's (start / stop / abort, onresult / onerror / onend), so 🎤 Ask and "Hey Lofi" work in both.
 */
const isNative = () => typeof window !== 'undefined' && !!(window as any).Capacitor?.isNativePlatform?.();

type Result = { resultIndex: number; results: { 0: { transcript: string }; isFinal?: boolean }[] };

/** The phone's recognizer, shaped like the browser's. One phrase per start (the wake word restarts it when it ends). */
export class NativeRecognizer {
  lang = 'en-IN';
  continuous = false;
  interimResults = true;
  onresult: ((e: Result) => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  private ended = false;
  private last = '';
  private handles: { remove: () => Promise<void> }[] = [];

  async start() {
    this.ended = false;
    this.last = '';
    try {
      const { SpeechRecognition } = await import('@capacitor-community/speech-recognition');
      if (!(await SpeechRecognition.available()).available) return this.fail('not-available');
      let perm = await SpeechRecognition.checkPermissions();
      if (perm.speechRecognition !== 'granted') perm = await SpeechRecognition.requestPermissions();
      if (perm.speechRecognition !== 'granted') return this.fail('not-allowed');
      const said = (m?: string[]) => { const t = String(m?.[0] || ''); if (t) { this.last = t; this.onresult?.({ resultIndex: 0, results: [{ 0: { transcript: t }, isFinal: false }] }); } };
      this.handles.push(await SpeechRecognition.addListener('partialResults', (d) => said(d.matches)));
      this.handles.push(await SpeechRecognition.addListener('listeningState', (d) => { if (d.status === 'stopped') this.finish(true); }));
      const r = await SpeechRecognition.start({ language: this.lang, partialResults: true, popup: false, maxResults: 1 });
      said(r?.matches);
    } catch (e: any) {
      // "No match" / silence ends the turn quietly, as the browser's does
      if (/no match|didn.?t understand|speech timeout|no speech/i.test(String(e?.message || e))) return this.finish(true);
      return this.fail('network');
    }
  }
  async stop() { try { const { SpeechRecognition } = await import('@capacitor-community/speech-recognition'); await SpeechRecognition.stop(); } catch {} this.finish(); }
  abort() { void this.stop(); }

  private fail(error: string) { this.onerror?.({ error }); this.finish(); }
  // `done`: it ended normally, so what was heard last is final (as the browser marks it)
  private finish(done = false) {
    if (this.ended) return;
    this.ended = true;
    if (done && this.last) this.onresult?.({ resultIndex: 0, results: [{ 0: { transcript: this.last }, isFinal: true }] });
    this.handles.splice(0).forEach((h) => { h.remove().catch(() => {}); });
    this.onend?.();
  }
}

/** The recognizer to use here, or null where there's none. */
export function speechRecognizer(): any {
  if (typeof window === 'undefined') return null;
  if (isNative()) return NativeRecognizer;
  return (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition || null;
}

/**
 * 🎙️ The mic held off (a reminder ringing / speaking): "Hey …" listening stops, and starts again once released.
 * Phones quiet other sounds while their mic listens, so a reminder's sound and voice would be lost otherwise.
 */
let held = false;
export const micHeld = () => held;
export function holdMic(on: boolean) {
  held = on;
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('lifemgr-mic-hold', { detail: on }));
}
