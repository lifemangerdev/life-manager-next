/*
 * 🗣️ Reminders read out loud ("Gym starts at 9 AM"), along with the alarm sound: the browser's own voice, or the
 * phone's text-to-speech in the Android app (its web view has no voice of its own). Off in Settings › Reminders.
 */
import { Capacitor } from '@capacitor/core';

/** Your first name, to start what's said with (About me › name). */
export const firstName = (me: any) => String(me?.name || '').trim().split(/\s+/)[0] || '';
/** What's said: "Dev, Gym, starts at 9:00 AM, in 2 minutes." (your name first when it's set). */
export const withName = (text: string, name: string) => (name ? `${name}, ${text}` : text);

/** What's said for a reminder. */
export const spokenFor = (p: { name: string; from?: string; up?: boolean }, lead: number, time: (hhmm: string) => string) =>
  p.up ? `Time's up: ${p.name}.`
  : !p.from ? `${p.name}.`
  : lead ? `${p.name}, starts at ${time(p.from)}, in ${lead} minute${lead === 1 ? '' : 's'}.`
  : `${p.name}, starting now.`;

/**
 * Browsers only speak for a page you've clicked or tapped: the first tap says nothing, out loud, so later reminders
 * (with no tap of their own) can be read out.
 */
export function unlockSpeech() {
  if (typeof window === 'undefined' || Capacitor.isNativePlatform() || !window.speechSynthesis) return () => {};
  const go = () => {
    try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; window.speechSynthesis.speak(u); } catch {}
    off();
  };
  const off = () => { window.removeEventListener('pointerdown', go, true); window.removeEventListener('keydown', go, true); };
  window.addEventListener('pointerdown', go, true);
  window.addEventListener('keydown', go, true);
  return off;
}

/** Stops anything being said. */
export async function stopSpeaking() {
  try {
    if (Capacitor.isNativePlatform()) { const { TextToSpeech } = await import('@capacitor-community/text-to-speech'); await TextToSpeech.stop(); return; }
    window.speechSynthesis?.cancel();
  } catch { /* nothing to stop */ }
}

/** Says it once, and finishes when it's been said; any speaking already going on is cut short. Fails quietly where there's no voice. */
export async function speak(text: string): Promise<void> {
  if (!text.trim()) return;
  // never waits longer than it could take to say (in case the end isn't reported)
  const most = new Promise<void>((r) => setTimeout(r, 1500 + text.length * 90));
  try {
    if (Capacitor.isNativePlatform()) {
      const { TextToSpeech } = await import('@capacitor-community/text-to-speech');
      await TextToSpeech.stop().catch(() => {});
      // Indian English, else the phone's own voice
      const say = (lang?: string) => TextToSpeech.speak({ text, ...(lang ? { lang } : {}), rate: 1, pitch: 1, volume: 1, category: 'playback' });
      await Promise.race([say('en-IN').catch(() => say()), most]);
      return;
    }
    const s = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
    if (!s) return;
    s.cancel();
    // (some browsers drop what's said straight after cancelling)
    await new Promise((r) => setTimeout(r, 80));
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-IN';
    const done = new Promise<void>((r) => { u.onend = () => r(); u.onerror = () => r(); });
    s.speak(u);
    await Promise.race([done, most]);
  } catch { /* no voice here */ }
}
