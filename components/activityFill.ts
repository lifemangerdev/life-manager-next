'use client';
import { useStore } from '@/lib/store';
import { activityNamed, actLists } from '@/lib/activityList';
import { copyAtt, setSplitValue } from './Crud';

/**
 * 🧩 Adding to the Current or Ideal schedule, Habits or the Time tracker: a name that's already in Lists › Activity list
 * brings its 🧩 category into the form as it's typed (when none is picked yet), and its 🖼️ photo once saved (when none
 * was added; the Time tracker has no photo), and for a schedule its delegatability, notes and duration too. Nothing
 * already chosen is changed.
 */
export function useActivityFill(k: 'sch' | 'schi' | 'scho' | 'scha' | 'schs' | 'schos' | 'schsn' | 'scht' | 'workScheduleActivity' | 'hab' | 'tt', nameField: string) {
  const { list, patch } = useStore();
  const find = (name: any) => activityNamed(actLists(list), name);
  const onChange = (form: HTMLFormElement, name: string) => {
    const cat = form.elements.namedItem('cat') as HTMLInputElement | HTMLSelectElement | null;
    // a category you pick yourself stays (the box starts on its first choice, so that alone isn't "picked")
    if (name === 'cat') { if (cat && cat.value !== form.dataset.catAuto) form.dataset.catTouched = '1'; return; }
    if (name !== nameField) return;
    const box = form.elements.namedItem(nameField) as HTMLInputElement | null;
    const a = find(box?.value);
    if (!a) return;
    // 🗒️ its notes, when none are typed yet
    const notes = form.elements.namedItem('notes') as HTMLInputElement | HTMLTextAreaElement | null;
    if (a.notes && notes && !notes.value.trim() && k !== 'tt') { notes.value = a.notes; notes.dispatchEvent(new Event('input', { bubbles: true })); }
    if (!a.cat || !cat || form.dataset.catTouched === '1' || cat.value === a.cat) return;
    form.dataset.catAuto = a.cat;
    if (cat instanceof HTMLSelectElement) {
      if (![...cat.options].some((o) => o.value === a.cat)) return;
      cat.value = a.cat;
      cat.dispatchEvent(new Event('change', { bubbles: true }));
    } else setSplitValue(cat, a.cat);
  };
  const onAdded = async (r: any) => {
    const a = find(r[nameField]);
    if (!a) return;
    const ch: any = {};
    if (k !== 'tt' && a.activityColor && !r.activityColor) ch.activityColor = a.activityColor;
    if (a.cat && r.cat !== a.cat && !r.cat) ch.cat = a.cat;
    // 🔗 linked to an Activity list activity: its delegatability, notes and duration come too (schedules only)
    if (k !== 'tt' && k !== 'hab') {
      if (a.delegatable && !r.delegatable) ch.delegatable = true;
      if (a.notes && !String(r.notes || '').trim()) ch.notes = a.notes;
      if (a.mins != null && !r.minDur && !(r.from && r.to)) ch.minDur = a.mins;
    }
    if (k !== 'tt' && !r.photo && a.photo) { const p = await copyAtt(a.photo, `${k}-${r.id}-photo`); if (p) ch.photo = p; }
    if (Object.keys(ch).length) patch(k, r.id, ch);
  };
  return { onChange, onAdded };
}
