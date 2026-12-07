/**
 * ⏳ A live countdown timer ("10 minute timer", started from ✨ Ask or by you): kept in the store as `cdRun`
 * ({ name, mins, end }), so it carries on after a reload and shows on your other devices too. In the Android app the
 * phone also gets a notification at the end, even when the app is closed.
 */
export const CD_KEY = 'cdRun';
const NOTE_ID = 7_301;
const native = () => typeof window !== 'undefined' && !!(window as any).Capacitor?.isNativePlatform?.();

export function startCountdown(setKey: (k: string, v: any) => void, mins: number, name = 'Timer') {
  const end = new Date(Date.now() + Math.round(mins * 60_000)).toISOString();
  setKey(CD_KEY, { name, mins, end, started: new Date().toISOString() });
  if (native()) import('@capacitor/local-notifications').then(async ({ LocalNotifications }) => {
    try {
      if ((await LocalNotifications.checkPermissions()).display !== 'granted') await LocalNotifications.requestPermissions();
      await LocalNotifications.cancel({ notifications: [{ id: NOTE_ID }] });
      await LocalNotifications.schedule({ notifications: [{ id: NOTE_ID, title: `⏰ ${name}: time's up`, body: `Your ${fmtCountdownLen(mins)} timer has finished.`, schedule: { at: new Date(end), allowWhileIdle: true } }] });
    } catch {}
  }).catch(() => {});
}

export function stopCountdown(setKey: (k: string, v: any) => void) {
  setKey(CD_KEY, null);
  if (native()) import('@capacitor/local-notifications').then(({ LocalNotifications }) => LocalNotifications.cancel({ notifications: [{ id: NOTE_ID }] })).catch(() => {});
}

/** "25 min", "30 s", "1 h 30 min" */
export const fmtCountdownLen = (mins: number) => {
  if (mins < 1) return `${Math.round(mins * 60)} s`;
  const h = Math.floor(mins / 60), m = Math.round(mins % 60);
  return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
};
/** What's left, "mm:ss" (or "h:mm:ss"). */
export const fmtLeft = (ms: number) => {
  const t = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(s).padStart(2, '0')}`;
};

/** 🔔 A short three-note chime (no sound file needed). */
export function chime(context?: AudioContext) {
  try {
    const ctx: AudioContext = context ?? new (window.AudioContext || (window as any).webkitAudioContext)();
    [0, 0.35, 0.7].forEach((at) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(0.25, ctx.currentTime + at); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + at + 0.3); o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + at); o.stop(ctx.currentTime + at + 0.3); });
  } catch {}
}
