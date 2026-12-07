export type MedStep = { name: string; secs: number; sound: string };
/** 🧘 Breath meditation: one round of breathing, in seconds. */
export const BREATH: MedStep[] = [
  { name: 'Inhale', secs: 4, sound: '/sounds/inhale.m4a' },
  { name: 'Hold', secs: 6, sound: '' },
  { name: 'Exhale', secs: 8, sound: '/sounds/exhale.m4a' },
];
/** 🕉️ Om meditation: one chant (about 10 seconds), then a breath before the next. */
export const OM: MedStep[] = [{ name: 'ॐ', secs: 12, sound: '/sounds/om.m4a' }];
/** 🤫 Silent meditation: no sound at all until the bell, and no rounds to count. */
export const SILENT: MedStep[] = [{ name: 'Silence', secs: 60, sound: '' }];
export const roundSecs = (steps: MedStep[]) => steps.reduce((a, b) => a + b.secs, 0);
export const ROUND_SECS = roundSecs(BREATH);

/** Where `elapsed` seconds falls: the step, whole seconds left in it (counting down to 1), and rounds finished. */
export function breathAt(elapsed: number, steps: MedStep[] = BREATH) {
  const round = roundSecs(steps), t = Math.max(0, elapsed), rounds = Math.floor(t / round);
  let inRound = t - rounds * round;
  for (let i = 0; i < steps.length; i++) {
    if (inRound < steps[i].secs) return { i, step: steps[i], left: Math.ceil(steps[i].secs - inRound), rounds };
    inRound -= steps[i].secs;
  }
  return { i: 0, step: steps[0], left: steps[0].secs, rounds: rounds + 1 };
}

export const BELL = '/sounds/bell.m4a';
/** While a session is open it ends the running timer itself, with the bell, so the timer's alarm waits (Reminders). */
export const breathSession = { on: false, silent: false };

/** What's left of a session with an end: whole rounds that still fit or are under way, and the time as "m:ss" (with hours when long). */
export function medLeft(endAt: number, now: number, steps: MedStep[] = BREATH) {
  const secs = Math.max(0, Math.ceil((endAt - now) / 1000));
  const h = Math.floor(secs / 3600), m = Math.floor((secs % 3600) / 60), s = String(secs % 60).padStart(2, '0');
  return { rounds: Math.ceil(secs / roundSecs(steps)), time: h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}` };
}
