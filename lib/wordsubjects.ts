/* Words' subjects and Study › Subjects are one list: a subject put on a word is added there at once. */
export function withSubjects(prev: any, next: any) {
  if (prev.word === next.word || !Array.isArray(next.word)) return next;
  const subs: any[] = Array.isArray(next.wsub) ? next.wsub : [];
  const have = new Set(subs.map((s) => String(s.name || '').trim().toLowerCase()));
  const more: string[] = [];
  next.word.forEach((w: any) => ([] as string[]).concat(w.subj || []).forEach((s) => {
    const name = String(s).trim(), key = name.toLowerCase();
    if (key && !have.has(key)) { have.add(key); more.push(name); }
  }));
  if (!more.length) return next;
  const now = Date.now(), created = new Date(now).toISOString();
  return { ...next, wsub: [...subs, ...more.map((name, i) => ({ id: now + i, name, created }))] };
}
