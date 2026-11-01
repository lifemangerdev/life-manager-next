/** Do not disturb (Settings › Reminders): on until turned off, or during daily quiet hours, which can run past midnight. */
export function dndOn(prof: any, now = new Date()) {
  if (prof?.dnd === 'on') return true;
  if (!prof?.dndFrom || !prof?.dndTo) return false;
  const mins = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  const at = now.getHours() * 60 + now.getMinutes(), from = mins(prof.dndFrom), to = mins(prof.dndTo);
  return from <= to ? at >= from && at < to : at >= from || at < to;
}
