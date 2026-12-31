/** 🎓 Study › Subjects ↔ 🛠️ Skills: cover photo, notes, name and the "also" checkboxes keep matching rows in step. */
export const subjectSkillKey = (v: any) => String(v ?? '').replace(/^(?:[\p{Extended_Pictographic}\uFE0F\u200D]+\s*)+/u, '').trim().toLowerCase();

const samePhoto = (a: any, b: any) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const sameName = (a: any, b: any) => !!a && !!b && subjectSkillKey(a) === subjectSkillKey(b);
const nowIso = () => new Date().toISOString();
/** True when a sync actually added or replaced a row (compares rows, not array identity). */
export const changedRows = (before: any[] | undefined, after: any[]) => after.length !== (before?.length || 0) || after.some((r, i) => r !== before![i]);

/**
 * Apply one subject (or every subject) to the Skills list.
 * `create` (used when saving a subject marked "Is it skill also?") adds a Skill when none matches.
 * A subject without a photo or notes never wipes the Skill's, unless explicitly removed (`before`).
 */
export function syncSubjectSkills(skills: any[] | undefined, subjects: any[], opts?: { after?: any; before?: any; create?: boolean }): any[] {
  const rows = skills || [];
  const apply = (current: any[], after: any, before?: any, create = false) => {
    const name = String(after?.name || '').trim();
    if (!name) return current;
    const wasName = String(before?.name || '').trim();
    const existing = current.find((s: any) => sameName(s.title, name) || (!!wasName && sameName(s.title, wasName)));
    if (!existing && !(create && !!after?.isSkill)) return current;
    const now = nowIso();
    if (!existing) return [...current, { id: Date.now(), title: name, isSubj: true, photo: after.photo || null, notes: after.notes || '', status: 'Want to learn', created: now, edited: now }];
    const next: any = { ...existing };
    if (name !== existing.title && (!wasName || name !== wasName)) next.title = name;
    if (after.photo) next.photo = after.photo;
    else if (before?.photo) next.photo = null;
    if (after.notes) next.notes = after.notes;
    else if (before?.notes) next.notes = '';
    const flagChanged = !!before && !!after?.isSkill !== !!before.isSkill;
    if (flagChanged) next.isSubj = !!after.isSkill;
    else if (after.isSkill && !existing.isSubj) next.isSubj = true;
    if (next.title === existing.title && next.notes === (existing.notes || '') && samePhoto(next.photo, existing.photo) && !!next.isSubj === !!existing.isSubj) return current;
    next.edited = now;
    return current.map((s: any) => s === existing ? next : s);
  };
  const targets = opts?.after ? [opts.after] : subjects;
  return targets.reduce((acc, subject) => apply(acc, subject, opts?.before, !!opts?.create), rows);
}

/**
 * Apply one skill (or every skill) to the Subjects list.
 * `create` (used when saving a skill marked "Is it subject also?") adds a Subject when none matches.
 */
export function syncSkillSubjects(subjects: any[] | undefined, skills: any[], opts?: { after?: any; before?: any; create?: boolean }): any[] {
  const rows = subjects || [];
  const apply = (current: any[], after: any, before?: any, create = false) => {
    const name = String(after?.title || '').trim();
    if (!name) return current;
    const wasName = String(before?.title || '').trim();
    const existing = current.find((s: any) => sameName(s.name, name) || (!!wasName && sameName(s.name, wasName)));
    if (!existing && !(create && !!after?.isSubj)) return current;
    const now = nowIso();
    if (!existing) return [...current, { id: Date.now(), name, isSkill: true, photo: after.photo || null, notes: after.notes || '', created: now, edited: now }];
    const next: any = { ...existing };
    if (name !== existing.name && (!wasName || name !== wasName)) next.name = name;
    if (after.photo) next.photo = after.photo;
    else if (before?.photo) next.photo = null;
    if (after.notes) next.notes = after.notes;
    else if (before?.notes) next.notes = '';
    const flagChanged = !!before && !!after?.isSubj !== !!before.isSubj;
    if (flagChanged) next.isSkill = !!after.isSubj;
    else if (after.isSubj && !existing.isSkill) next.isSkill = true;
    if (next.name === existing.name && next.notes === (existing.notes || '') && samePhoto(next.photo, existing.photo) && !!next.isSkill === !!existing.isSkill) return current;
    next.edited = now;
    return current.map((s: any) => s === existing ? next : s);
  };
  const targets = opts?.after ? [opts.after] : skills;
  return targets.reduce((acc, skill) => apply(acc, skill, opts?.before, !!opts?.create), rows);
}

/** A subject with no cover photo shows the photo of its matching Skill (e.g. one set before the subject had one). */
export function fillSubjectPhotos(subjects: any[] | undefined, skills: any[]): any[] {
  const byName = new Map<string, any>();
  for (const s of skills || []) if (s.photo) byName.set(subjectSkillKey(s.title), s.photo);
  return (subjects || []).map((sub: any) => (!sub.photo && byName.get(subjectSkillKey(sub.name)) ? { ...sub, photo: byName.get(subjectSkillKey(sub.name)) } : sub));
}
