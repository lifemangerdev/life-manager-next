/**
 * ✍️ Ask can add and change entries, but never by itself: the model only *proposes* (add_row / update_row), the answer
 * comes back with those proposals, and each is saved only when you tap ✅ Apply in the Ask panel (through the app's own
 * store, so it syncs like anything you add). Nothing is ever deleted. Secrets, ID numbers and files can't be written.
 */
import { C } from './config';
import { ASK_SETTINGS, settingAction, type SettingAction } from './askSettings';
import { BINARY, SECRET, type Sections } from './askdata';

export type AskAction = { op: 'add' | 'update'; section: string; id?: string | number; values: Record<string, any>; label?: string }
  | SettingAction
  // ⏱️ timer actions run straight away (like tapping Start / Stop), no Apply
  | { op: 'tracker-start'; task: string; cat: string; label?: string } | { op: 'tracker-stop'; label?: string }
  | { op: 'countdown-start'; mins: number; name: string; label?: string } | { op: 'countdown-stop'; label?: string };

const pairs = { type: 'array', description: 'The fields to set, each as { field, value }. Field names are the section\'s field keys (see the overview, or the error listing them). Dates YYYY-MM-DD, times HH:MM, numbers as plain digits.', items: { type: 'object', properties: { field: { type: 'string' }, value: { type: 'string' } }, required: ['field', 'value'] } };

export const WRITE_TOOLS = [
  {
    name: 'set_app_setting',
    description: 'Propose turning a Life Manager setting on or off. dnd = Do Not Disturb for all apps, dndMobile = mobile app only, dndWeb = web app only, reminders = all schedule/habit/todo reminders, remHab = habit reminders, remTodo = Todo and Goals reminders. Changes are permanent until changed again; this tool cannot schedule a temporary change or change phone settings. Proposals require Apply.',
    input_schema: { type: 'object', properties: { key: { type: 'string', enum: Object.keys(ASK_SETTINGS) }, value: { type: 'string', enum: ['on', 'off'] } }, required: ['key', 'value'] },
  },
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
export const isWriteTool = (name: string) => WRITE_TOOLS.some((tool) => tool.name === name) || name in TIMER_TOOLS_BY_NAME;

/** ⏱️ The Time Tracker and a ⏳ countdown: done as soon as the answer arrives. */
export const TIMER_TOOLS = [
  { name: 'start_time_tracker', description: 'Start the Time Tracker on a task now (a timer already running is stopped and saved first). Runs straight away.', input_schema: { type: 'object', properties: { task: { type: 'string', description: 'What the user is doing, e.g. "Reading", "Client call"' }, category: { type: 'string', description: 'Its category if clear (e.g. Work, Study, Health); else leave out' } }, required: ['task'] } },
  { name: 'stop_time_tracker', description: 'Stop the running Time Tracker and save its entry. Runs straight away.', input_schema: { type: 'object', properties: { note: { type: 'string' } } } },
  { name: 'start_countdown', description: 'Start a live countdown timer (e.g. "10 minute timer", "remind me in 25 min to check the oven"). It shows ticking in the app and alerts when it ends. Runs straight away.', input_schema: { type: 'object', properties: { minutes: { type: 'number', description: 'Length in minutes (decimals allowed, e.g. 0.5 = 30 s)' }, label: { type: 'string', description: 'What it is for, e.g. "Tea", "Break"' } }, required: ['minutes'] } },
  { name: 'stop_countdown', description: 'Cancel the running countdown timer.', input_schema: { type: 'object', properties: { note: { type: 'string' } } } },
];
const TIMER_TOOLS_BY_NAME: Record<string, true> = Object.fromEntries(TIMER_TOOLS.map((t) => [t.name, true]));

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
  if (name === 'set_app_setting') {
    const action = settingAction(input?.key, input?.value);
    if (!action) return { error: 'Choose a supported setting and specify on or off.' };
    if (out.length >= 20) return { error: 'Propose at most 20 changes at once.' };
    out.push(action);
    return { status: 'proposed', note: 'The user can tap Apply to save this setting.' };
  }
  if (name === 'start_time_tracker') {
    const task = String(input?.task || '').trim().slice(0, 120);
    if (!task) return { error: 'Say what the timer is for (task).' };
    out.push({ op: 'tracker-start', task, cat: String(input?.category || '').trim().slice(0, 60) || 'Other', label: `⏱️ Time Tracker started: ${task}` });
    return { status: 'done', note: 'The Time Tracker is running on it now.' };
  }
  if (name === 'stop_time_tracker') { out.push({ op: 'tracker-stop', label: '⏹️ Time Tracker stopped and saved' }); return { status: 'done', note: 'Stopped; its entry is saved (if one was running).' }; }
  if (name === 'start_countdown') {
    const mins = +input?.minutes;
    if (!(mins > 0) || mins > 24 * 60) return { error: 'Give the length in minutes (more than 0, at most 24 hours).' };
    const nm = String(input?.label || '').trim().slice(0, 80) || 'Timer';
    out.push({ op: 'countdown-start', mins, name: nm, label: `⏳ Countdown: ${nm} · ${mins < 1 ? `${Math.round(mins * 60)} s` : `${+mins.toFixed(1)} min`}` });
    return { status: 'done', note: 'The countdown is running in the app now.' };
  }
  if (name === 'stop_countdown') { out.push({ op: 'countdown-stop', label: '⏹️ Countdown cancelled' }); return { status: 'done' }; }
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
