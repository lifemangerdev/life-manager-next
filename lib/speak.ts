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

/** 🗣️ Your voice (Settings › Reminders): which of the device's voices, how fast and how high; '' = the default (Indian English). */
export type VoicePrefs = { voice: string; rate: number; pitch: number };
let prefs: VoicePrefs = { voice: '', rate: 1, pitch: 1 };
export const setVoicePrefs = (p: Partial<VoicePrefs>) => { prefs = { voice: String(p.voice || ''), rate: Math.min(2, Math.max(0.5, +(p.rate ?? 1) || 1)), pitch: Math.min(2, Math.max(0.5, +(p.pitch ?? 1) || 1)) }; };
export type VoiceOption = { id: string; label: string; lang: string };
/** The voices this device can speak with (English and Hindi first), for the picker. */
export async function listVoices(): Promise<VoiceOption[]> {
  const rank = (lang: string) => (/^en[-_]IN/i.test(lang) ? 0 : /^hi/i.test(lang) ? 1 : /^en/i.test(lang) ? 2 : 3);
  const tidy = (v: VoiceOption[]) => v.sort((a, b) => rank(a.lang) - rank(b.lang) || a.label.localeCompare(b.label));
  try {
    if (Capacitor.isNativePlatform()) {
      const { TextToSpeech } = await import('@capacitor-community/text-to-speech');
      const { voices } = await TextToSpeech.getSupportedVoices();
      return tidy(voices.map((v) => ({ id: v.voiceURI || v.name, label: `${v.name} (${v.lang})`, lang: v.lang })));
    }
    const s = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
    if (!s) return [];
    let vs = s.getVoices();
    // (some browsers load their voices a moment later)
    if (!vs.length) vs = await new Promise((r) => { const t = setTimeout(() => r(s.getVoices()), 1500); s.addEventListener?.('voiceschanged', () => { clearTimeout(t); r(s.getVoices()); }, { once: true }); });
    return tidy(vs.map((v) => ({ id: v.voiceURI || v.name, label: `${v.name} (${v.lang})`, lang: v.lang })));
  } catch { return []; }
}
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

/**
 * Says it once, and finishes when it's been said; any speaking already going on is cut short. Resolves true when the voice
 * spoke, false where there's no voice or it didn't start (blocked, an error, a background tab), so a reminder can ring instead.
 */
export async function speak(text: string): Promise<boolean> {
  if (!text.trim()) return false;
  // never waits longer than it could take to say (in case the end isn't reported)
  const most = new Promise<void>((r) => setTimeout(r, 1500 + text.length * 90));
  try {
    if (Capacitor.isNativePlatform()) {
      const { TextToSpeech } = await import('@capacitor-community/text-to-speech');
      await TextToSpeech.stop().catch(() => {});
      // your picked voice, else Indian English, else the phone's own voice
      let voice: number | undefined, vlang: string | undefined;
      if (prefs.voice) { try { const { voices } = await TextToSpeech.getSupportedVoices(); const i = voices.findIndex((v) => (v.voiceURI || v.name) === prefs.voice); if (i >= 0) { voice = i; vlang = voices[i].lang; } } catch {} }
      const say = (lang?: string) => TextToSpeech.speak({ text, ...(lang ? { lang } : {}), ...(voice !== undefined ? { voice } : {}), rate: prefs.rate, pitch: prefs.pitch, volume: 1, category: 'playback' });
      await Promise.race([say(vlang || 'en-IN').catch(() => say()), most]);
      return true;
    }
    // 🔊 through the page (casting / Bluetooth), else the browser's voice if that fails
    if (cloudKey) {
      try { await playClip(await cloudClip(text), most); return true; } catch { /* the browser's own voice below */ }
    }
    const s = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
    if (!s) return false;
    s.cancel();
    // (some browsers drop what's said straight after cancelling)
    await new Promise((r) => setTimeout(r, 80));
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-IN';
    const picked = prefs.voice ? s.getVoices().find((v) => (v.voiceURI || v.name) === prefs.voice) : undefined;
    if (picked) { u.voice = picked; u.lang = picked.lang; }
    u.rate = prefs.rate; u.pitch = prefs.pitch;
    // it counts as working once it starts; an error, or no start within a few seconds (blocked, or a background tab), doesn't
    let ended = false;
    const done = new Promise<void>((r) => { u.addEventListener('end', () => { ended = true; r(); }); u.addEventListener('error', () => r()); });
    const started = new Promise<boolean>((r) => { u.addEventListener('start', () => r(true)); u.addEventListener('error', () => r(false)); u.addEventListener('end', () => r(true)); setTimeout(() => r(false), START_WAIT); });
    s.speak(u);
    if (!(await started) && !ended) { s.cancel(); return false; }
    await Promise.race([done, most]);
    return true;
  } catch { return false; /* no voice here */ }
}
/** How long the browser's voice may take to start before it counts as not working. */
const START_WAIT = 3000;
