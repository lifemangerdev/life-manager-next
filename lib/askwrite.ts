/**
 * ✍️ Ask can add and change entries, but never by itself: the model only *proposes* (add_row / update_row), the answer
 * comes back with those proposals, and each is saved only when you tap ✅ Apply in the Ask panel (through the app's own
 * store, so it syncs like anything you add). Nothing is ever deleted. Secrets, ID numbers and files can't be written.
 */
import { C } from './config';
import { BINARY, SECRET, type Sections } from './askdata';

export type AskAction = { op: 'add' | 'update'; section: string; id?: string | number; values: Record<string, any>; label?: string };

const pairs = { type: 'array', description: 'The fields to set, each as { field, value }. Field names are the section\'s field keys (see the overview, or the error listing them). Dates YYYY-MM-DD, times HH:MM, numbers as plain digits.', items: { type: 'object', properties: { field: { type: 'string' }, value: { type: 'string' } }, required: ['field', 'value'] } };

export const WRITE_TOOLS = [
  {
    name: 'add_row',
    description: 'Propose adding a new entry to one of the user\'s lists (e.g. an expense, a task, a contact, a habit log, a note). It is NOT saved yet: the user sees it and taps Apply to save it. Use when the user asks to add, log, create or record something.',
    input_schema: { type: 'object', properties: { section: { type: 'string', description: 'List key, e.g. "exp", "todo", "con", "note", "water"' }, fields: pairs, summary: { type: 'string', description: 'A short human description, e.g. "Expense ₹200 · Food · today"' } }, required: ['section', 'fields'] },
  },
  {
    name: 'update_row',
    description: 'Propose changing fields of an existing entry (find its id with search_rows first). Not saved until the user taps Apply. Use when the user asks to edit, update, rename, mark done or move something. Deleting is not possible.',
    input_schema: { type: 'object', properties: { section: { type: 'string' }, id: { type: 'string', description: 'The entry\'s id from search_rows' }, fields: pairs, summary: { type: 'string' } }, required: ['section', 'id', 'fields'] },
  },
];
export const isWriteTool = (name: string) => name === 'add_row' || name === 'update_row';

/** Fields Ask may write on a list: its own fields (plus Personal / Work), never secrets, ID numbers or files. */
export const writableFields = (section: string) => {
  const c = C[section];
  if (!c?.f) return null;
  const names = c.f.filter((f: any) => f.t !== 'file' && !SECRET.has(f.n) && !BINARY.has(f.n) && !f.derive).map((f: any) => f.n);
  return new Set([...names, 'share', 'biz']);
};
const numberField = (section: string, n: string) => C[section]?.f?.some((f: any) => f.n === n && f.t === 'number');

/** Check one proposal (against the lists, their fields and, for a change, the entry) and keep it; the result goes back to the model. */
export function propose(S: Sections, name: string, input: any, out: AskAction[]) {
  const section = String(input?.section || '');
  const ok = writableFields(section);
  if (!ok) return { error: `"${section}" isn't a list that can be added to. Use a list key such as exp, inc, todo, goal, con, note, water, meal, hab, ev.` };
  const values: Record<string, any> = {}, bad: string[] = [];
  for (const p of Array.isArray(input?.fields) ? input.fields : []) {
    const f = String(p?.field || ''), v = p?.value;
    if (!ok.has(f)) { bad.push(f); continue; }
    // a dropdown's value must be one of its options (matched ignoring case)
    const fd: any = C[section]?.f?.find((x: any) => x.n === f);
    if (fd && ['select', 'radio'].includes(fd.t) && Array.isArray(fd.o) && fd.o.length && typeof v === 'string') {
      const hit = fd.o.find((o: any) => String(Array.isArray(o) ? o[0] : o).toLowerCase() === v.toLowerCase());
      if (hit === undefined) return { error: `"${v}" isn't an option for ${f} on "${section}". Options: ${fd.o.map((o: any) => (Array.isArray(o) ? o[0] : o)).join(', ')}` };
      values[f] = Array.isArray(hit) ? hit[0] : hit;
      continue;
    }
    values[f] = numberField(section, f) && v !== '' && !isNaN(+v) ? +v : v;
  }
  if (bad.length) return { error: `Unknown or protected fields on "${section}": ${bad.join(', ')}. Fields you can set: ${[...ok].join(', ')}` };
  if (!Object.keys(values).length) return { error: 'No fields to set.' };
  if (name === 'update_row') {
    const id = String(input?.id ?? '');
    const row = Array.isArray(S[section]) ? S[section].find((r: any) => String(r?.id) === id) : null;
    if (!row) return { error: `No entry with id ${id} in "${section}". Find it with search_rows first.` };
    out.push({ op: 'update', section, id: row.id, values, label: String(input?.summary || '').slice(0, 200) || undefined });
  } else {
    out.push({ op: 'add', section, values, label: String(input?.summary || '').slice(0, 200) || undefined });
  }
  if (out.length > 20) { out.pop(); return { error: 'That is too many changes at once (20 at most). Ask the user to do the rest in a second message.' }; }
  return { status: 'proposed', note: 'Shown to the user to confirm with Apply; not saved yet. Tell them to tap Apply.' };
}
