/*
 * ✅ ⇄ 🏔️ A todo made into a goal, or a goal into a todo (from its ✏️ edit form): what both have comes across (name,
 * dates, status, life area, Personal / Work and which business or job, why, priority flags, photo, people, notes);
 * the todo's tags join its notes, since goals have no tags.
 */
const pick = (r: any, keys: string[]) => Object.fromEntries(keys.filter((k) => r[k] !== undefined && r[k] !== '').map((k) => [k, r[k]]));

/** A todo's "work" ("biz:<id>", a job's id, "frl:<id>") as a goal's businesses / jobs ("<id>", "wk:<id>"). */
const workToBiz = (w: any): string[] => { const v = String(w || ''); return !v ? [] : v.startsWith('biz:') ? [v.slice(4)] : v.startsWith('frl:') ? [] : [`wk:${v}`]; };
/** A goal's first business / job as a todo's "work". */
const bizToWork = (b: any): string => { const v = String(([] as any[]).concat(b || [])[0] || ''); return !v || v === '*' ? '' : v.startsWith('wk:') ? v.slice(3) : `biz:${v}`; };

export function todoToGoal(t: any, id = Date.now()) {
  const tags = ([] as any[]).concat(t.tags || []).filter(Boolean);
  const notes = [String(t.notes || '').trim(), tags.length ? `Tags: ${tags.map((x) => `#${x}`).join(' ')}` : ''].filter(Boolean).join('\n');
  return {
    id, kind: 'Goal', title: String(t.text || '').trim() || 'Untitled goal',
    ...pick(t, ['share', 'photo', 'rel', 'wcat', 'horizon', 'from', 'to', 'why', 'important', 'urgent']),
    ...(t.cat ? { area: t.cat } : {}), ...(workToBiz(t.work).length ? { biz: workToBiz(t.work) } : {}),
    ...(t.due ? { by: t.due } : {}), ...(t.dueT ? { byT: t.dueT } : {}),
    status: t.status || (t.done ? 'Completed' : 'Not started'), ...(notes ? { notes } : {}),
    created: new Date().toISOString(),
  };
}

export function goalToTodo(g: any, id = Date.now()) {
  return {
    id, text: String(g.title || '').trim() || 'Untitled task',
    ...pick(g, ['share', 'photo', 'rel', 'wcat', 'horizon', 'from', 'to', 'why', 'important', 'urgent', 'notes']),
    ...(g.area ? { cat: g.area } : {}), ...(bizToWork(g.biz) ? { work: bizToWork(g.biz) } : {}),
    ...(g.by ? { due: g.by } : {}), ...(g.byT ? { dueT: g.byT } : {}),
    status: g.status || 'Not started', done: g.status === 'Completed',
    created: new Date().toISOString(),
  };
}
