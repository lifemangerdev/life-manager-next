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

/*
 * 🔊 Casting / Bluetooth: the browser's own voice plays on this computer only (a cast tab carries the page's sound, not the
 * system voice). With this on, what's said is made into a sound by Google Cloud Text-to-Speech (your Google Maps key, with
 * that API turned on) and played by the page, so it goes wherever the page's sound goes. Off unless turned on in Settings.
 */
let cloudKey = '';
let playing: HTMLAudioElement | null = null;
const clips = new Map<string, string>();
export const setCloudVoice = (key: string | null | undefined) => { cloudKey = String(key || '').trim(); };
/** The sound of `text` from Google Cloud Text-to-Speech, as a data URL (the last 30 kept); throws with Google's reason. */
export async function cloudClip(text: string, key = cloudKey): Promise<string> {
  const had = clips.get(text);
  if (had) return had;
  const res = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(key)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ input: { text }, voice: { languageCode: 'en-IN' }, audioConfig: { audioEncoding: 'MP3' } }),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.audioContent) throw new Error(j?.error?.message || `Google Text-to-Speech didn’t answer (${res.status})`);
  const url = `data:audio/mpeg;base64,${j.audioContent}`;
  clips.set(text, url);
  if (clips.size > 30) clips.delete(clips.keys().next().value as string);
  return url;
}
/** Plays a clip and finishes when it has played (or `most` ms at the latest). */
async function playClip(url: string, most: Promise<void>) {
  playing?.pause();
  const a = new Audio(url);
  playing = a;
  const done = new Promise<void>((r) => { a.onended = () => r(); a.onerror = () => r(); });
  await a.play();
  await Promise.race([done, most]);
}
/** ▶ Hear it, through the page: '' when it played, else why not (e.g. the API isn't turned on for the key). */
export async function testCloudVoice(text: string, key: string): Promise<string> {
  try { await playClip(await cloudClip(text, key), new Promise((r) => setTimeout(r, 1500 + text.length * 90))); return ''; }
  catch (e: any) { return String(e?.message || e || 'It didn’t play'); }
}

/** Stops anything being said. */
export async function stopSpeaking() {
  try {
    if (Capacitor.isNativePlatform()) { const { TextToSpeech } = await import('@capacitor-community/text-to-speech'); await TextToSpeech.stop(); return; }
    playing?.pause(); playing = null;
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
    // 🔊 through the page (casting / Bluetooth), else the browser's voice if that fails
    if (cloudKey) {
      try { await playClip(await cloudClip(text), most); return; } catch { /* the browser's own voice below */ }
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
