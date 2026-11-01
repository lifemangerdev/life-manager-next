/** 🧘 Guided meditation: one round of breathing, in seconds. */
export const BREATH = [
  { name: 'Inhale', secs: 4, sound: '/sounds/inhale.m4a' },
  { name: 'Hold', secs: 6, sound: '' },
  { name: 'Exhale', secs: 8, sound: '/sounds/exhale.m4a' },
] as const;
export const ROUND_SECS = BREATH.reduce((a, b) => a + b.secs, 0);

/** Where `elapsed` seconds falls: the step, whole seconds left in it (counting down to 1), and rounds finished. */
export function breathAt(elapsed: number) {
  const t = Math.max(0, elapsed), rounds = Math.floor(t / ROUND_SECS);
  let inRound = t - rounds * ROUND_SECS;
  for (let i = 0; i < BREATH.length; i++) {
    if (inRound < BREATH[i].secs) return { i, step: BREATH[i], left: Math.ceil(BREATH[i].secs - inRound), rounds };
    inRound -= BREATH[i].secs;
  }
  return { i: 0, step: BREATH[0], left: BREATH[0].secs, rounds: rounds + 1 };
}

export const BELL = '/sounds/bell.m4a';
/** While a session is open it ends the running timer itself, with the bell, so the timer's alarm waits (Reminders). */
export const breathSession = { on: false };
