'use client';
import { useStore } from '@/lib/store';
import { activityNamed } from '@/lib/activityList';
import { copyAtt, setSplitValue } from './Crud';

/**
 * 🧩 Adding to the Current or Ideal schedule, Habits or the Time tracker: a name that's already in Lists › Activity list
 * brings its 🧩 category into the form as it's typed (when none is picked yet), and its 🖼️ photo once saved (when none
 * was added; the Time tracker has no photo), and for a schedule its delegatability, notes and duration too. Nothing
 * already chosen is changed.
 */
export function useActivityFill(k: 'sch' | 'schi' | 'scho' | 'scha' | 'schs' | 'schos' | 'hab' | 'tt', nameField: string) {
  const { list, patch } = useStore();
  const find = (name: any) => activityNamed({ sch: list('sch'), schi: list('schi'), hab: list('hab') }, name);
  const onChange = (form: HTMLFormElement, name: string) => {
    if (name !== nameField) return;
    const box = form.elements.namedItem(nameField) as HTMLInputElement | null;
    const a = find(box?.value);
    if (!a?.cat) return;
    const cat = form.elements.namedItem('cat') as HTMLInputElement | HTMLSelectElement | null;
    if (!cat || cat.value) return;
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
    if (!r.cat && a.cat) ch.cat = a.cat;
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
