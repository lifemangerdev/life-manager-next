export type MedStep = { name: string; secs: number; sound: string };
/** 🧘 Breath meditation: one round of breathing, in seconds. */
export const BREATH: MedStep[] = [
  { name: 'Inhale', secs: 4, sound: '/sounds/inhale.m4a' },
  { name: 'Hold', secs: 6, sound: '' },
  { name: 'Exhale', secs: 8, sound: '/sounds/exhale.m4a' },
];
/** 🕉️ Om meditation: one chant (about 10 seconds), then a breath before the next. */
export const OM: MedStep[] = [{ name: 'ॐ', secs: 12, sound: '/sounds/om.m4a' }];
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
export const breathSession = { on: false };
