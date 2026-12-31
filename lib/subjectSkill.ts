/** 🎓 Study › Subjects ↔ 🛠️ Skills: a subject's cover photo, notes and name keep its matching skill in step. */
export const subjectSkillKey = (v: any) => String(v ?? '').replace(/^(?:[\p{Extended_Pictographic}\uFE0F\u200D]+\s*)+/u, '').trim().toLowerCase();

const samePhoto = (a: any, b: any) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * Apply one subject (or every subject) to the Skills list.
 * `create` (used when saving a subject marked "Is it skill also?") adds a Skill when none matches.
 * A subject without a photo never wipes a Skill's photo unless its photo was explicitly removed (`before.photo`).
 */
export function syncSubjectSkills(skills: any[] | undefined, subjects: any[], opts?: { after?: any; before?: any; create?: boolean }): any[] {
  const rows = skills || [];
  const apply = (current: any[], after: any, before?: any, create = false) => {
    const name = String(after?.name || '').trim();
    if (!name) return current;
    const wasName = String(before?.name || '').trim();
    const match = (s: any) => {
      const t = subjectSkillKey(s.title);
      return t === subjectSkillKey(name) || (!!wasName && t === subjectSkillKey(wasName));
    };
    const existing = current.find(match);
    if (!existing && !(create && !!after?.isSkill)) return current;
    const now = new Date().toISOString();
    const photo = after.photo ? after.photo : before?.photo ? null : undefined;
    if (!existing) return [...current, { id: Date.now(), title: name, photo: after.photo || null, notes: after.notes || '', status: 'Want to learn', created: now, edited: now }];
    const next: any = { ...existing };
    if (name !== existing.title) next.title = name;
    if (photo !== undefined) next.photo = photo;
    if (after.notes) next.notes = after.notes;
    else if (before?.notes) next.notes = '';
    if (next.title === existing.title && next.notes === (existing.notes || '') && samePhoto(next.photo, existing.photo)) return current;
    next.edited = now;
    return current.map((s: any) => s === existing ? next : s);
  };
  const targets = opts?.after ? [opts.after] : subjects;
  return targets.reduce((acc, subject) => apply(acc, subject, opts?.before, !!opts?.create), rows);
}

/** A subject with no cover photo shows the photo of its matching Skill (e.g. one set before the subject had one). */
export function fillSubjectPhotos(subjects: any[] | undefined, skills: any[]): any[] {
  const byName = new Map<string, any>();
  for (const s of skills || []) if (s.photo) byName.set(subjectSkillKey(s.title), s.photo);
  return (subjects || []).map((sub: any) => (!sub.photo && byName.get(subjectSkillKey(sub.name)) ? { ...sub, photo: byName.get(subjectSkillKey(sub.name)) } : sub));
}
