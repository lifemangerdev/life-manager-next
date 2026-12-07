/*
 * 🔕 Do Not Disturb while meditating (Android app): on while a 🧘 meditation is open (Breath, Om, Silent) or the timer
 * runs a meditation, off once it's over (the phone's mode from before comes back). Settings › 🔕 Do Not Disturb.
 */
/** is this running timer a meditation: started from 🧘 Meditations, or a task / category named so */
export const isMedRun = (run: any) => !!run && (!!run.med || /meditat|\bdhyan|\bom\b|vipassana|mindful/i.test(`${run.task || ''} ${run.cat || ''}`));
export const isSilentMedRun = (run: { task?: string } | null | undefined) =>
  /\bsilent\s+meditation\b/i.test(run?.task || '');
/** on unless turned off in Settings */
export const medDndOn = (prof: any) => prof?.medDnd !== 'off';
/** what to do now: 'on', 'off', or '' (nothing changed) */
export function dndStep(was: boolean, meditating: boolean): 'on' | 'off' | '' {
  return meditating === was ? '' : meditating ? 'on' : 'off';
}
