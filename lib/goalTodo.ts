/**
 * 🏷️ a goal whose Type is ✅ Todo is a to-do: it moves to the to-do list (✅ Todo tab) with what it had, and leaves 🏔️ Goals.
 * Field names that differ: title → text, by / byT → due / dueT, area → cat, a parent goal → 🏔️ Goal. To-dos that were
 * under it become its sub-tasks.
 */
export const isTodoGoal = (g: any) => g?.kind === 'Todo';

export function goalAsTodo(g: any, id: number): any {
  const { title, by, byT, area, parent, kind, measure, steps, ...rest } = g;
  void kind;
  const notes = [rest.notes, measure ? `📏 ${measure}` : '', ...(Array.isArray(steps) ? steps.map((s: any) => `${s?.done ? '☑' : '☐'} ${s?.t ?? s?.text ?? s}`) : [])].filter(Boolean).join('\n');
  return { ...rest, id, text: title || '', due: by || '', dueT: byT || '', cat: area || rest.cat || '', goal: parent || '', parent: '', notes, fromGoal: g.id, edited: new Date().toISOString() };
}

/** the goal and to-do lists after moving every Todo-type goal; null when there's none */
export function moveTodoGoals(goals: any[], todos: any[], now = Date.now()): { goal: any[]; todo: any[] } | null {
  const moving = goals.filter(isTodoGoal);
  if (!moving.length) return null;
  const newId = new Map(moving.map((g, i) => [String(g.id), now + i]));
  const todo = todos.map((t) => (newId.has(String(t.goal)) ? { ...t, goal: '', parent: t.parent || newId.get(String(t.goal)) } : t));
  return { goal: goals.filter((g) => !isTodoGoal(g)), todo: [...todo, ...moving.map((g) => goalAsTodo(g, newId.get(String(g.id))!))] };
}
