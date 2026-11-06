/*
 * 🗣️ Reminders read out loud ("Gym starts at 9 AM"), along with the alarm sound: the browser's own voice, or the
 * phone's text-to-speech in the Android app (its web view has no voice of its own). Off in Settings › Reminders.
 */
import { Capacitor } from '@capacitor/core';

/** What's said for a reminder. */
export const spokenFor = (p: { name: string; from?: string; up?: boolean }, lead: number, time: (hhmm: string) => string) =>
  p.up ? `Time's up: ${p.name}.`
  : !p.from ? `${p.name}.`
  : lead ? `${p.name}, starts at ${time(p.from)}, in ${lead} minute${lead === 1 ? '' : 's'}.`
  : `${p.name}, starting now.`;

/** Stops anything being said. */
export async function stopSpeaking() {
  try {
    if (Capacitor.isNativePlatform()) { const { TextToSpeech } = await import('@capacitor-community/text-to-speech'); await TextToSpeech.stop(); return; }
    window.speechSynthesis?.cancel();
  } catch { /* nothing to stop */ }
}

/** Says it once; any speaking already going on is cut short. Fails quietly where there's no voice. */
export async function speak(text: string) {
  if (!text.trim()) return;
  try {
    if (Capacitor.isNativePlatform()) {
      const { TextToSpeech } = await import('@capacitor-community/text-to-speech');
      await TextToSpeech.stop().catch(() => {});
      await TextToSpeech.speak({ text, lang: 'en-IN', rate: 1, pitch: 1, volume: 1, category: 'playback' });
      return;
    }
    const s = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
    if (!s) return;
    s.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-IN';
    s.speak(u);
  } catch { /* no voice here */ }
}
