/*
 * 💪 → 🔤 Every muscle in the workout tab is also a word (Study › Words): the Muscles list and the muscles named in the plan
 * (exercises and day targets). A muscle whose name isn't a word yet becomes one, tagged "muscle"; renaming the muscle renames
 * the word made from it. Words are never deleted when a muscle goes.
 */
const key = (s: any) => String(s ?? '').trim().toLowerCase();

/** The muscle names in the workout tab, each once (as first written). */
export function muscleNames(S: any): string[] {
  const named = [
    ...[].concat(S.muscle || []).map((m: any) => m?.name),
    ...[].concat(S.wp || []).map((r: any) => r?.mus),
    ...Object.values(S.wpDays || {}).flat(),
  ].map((x: any) => String(x ?? '').trim()).filter(Boolean);
  return [...new Map(named.map((n) => [key(n), n])).values()];
}

/** The words to add (one per muscle that isn't a word yet) and the renames (a muscle's word named as it was before). */
export function muscleWordChanges(S: any, now = new Date()) {
  const words: any[] = [].concat(S.word || []);
  const have = new Set(words.map((w) => key(w.word)));
  const renames: [any, string][] = [];
  [].concat(S.muscle || []).forEach((m: any) => {
    const w = words.find((x) => x.musId != null && String(x.musId) === String(m?.id));
    if (w && m?.name && key(w.word) !== key(m.name) && !have.has(key(m.name))) { renames.push([w.id, String(m.name).trim()]); have.add(key(m.name)); }
  });
  const byName = new Map([].concat(S.muscle || []).map((m: any) => [key(m?.name), m]));
  let id = now.getTime();
  const adds = muscleNames(S).filter((n) => !have.has(key(n))).map((n) => ({
    id: id++, word: n, tags: ['muscle'], status: 'Not started', created: now.toISOString(),
    ...(byName.get(key(n)) ? { musId: (byName.get(key(n)) as any).id } : {}),
  }));
  return { adds, renames };
}
