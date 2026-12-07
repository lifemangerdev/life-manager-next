import { DAY_HORIZON } from './dayHorizon';
import { DAYS } from './util';
import { planSummary } from './dishes';

// 🏋️ a pre-workout meal between early morning and breakfast, and a post-workout one right after it
const horizonMeal = (key: (typeof DAY_HORIZON)[number]['key']): [string, string] => [
  key, DAY_HORIZON.find((period) => period.key === key)!.label,
];
export const MEAL_SLOTS: [string, string][] = [
  horizonMeal('early'), ['pre', 'Pre-workout meal'], ['post', 'Post-workout meal'], horizonMeal('morning'),
  ['breakfast', 'Breakfast'], horizonMeal('afternoon'), ['lunch', 'Lunch'], horizonMeal('evening'),
  ['mid', 'Afternoon ~ Evening mid'], ['dinner', 'Dinner'], horizonMeal('night'), horizonMeal('lateNight'),
];

/** What the weekly meal plan says for a date, in meal order. The plan repeats each week, so days already gone show nothing: it can't say what was planned then. */
export function mealsOn(d: string, plan: any, from: string): { slot: string; food: string }[] {
  if (d < from) return [];
  const day = plan?.[DAYS[(new Date(d + 'T12:00').getDay() + 6) % 7]] || {};
  return MEAL_SLOTS.filter(([k]) => day[k]).map(([k, slot]) => ({ slot, food: planSummary(day[k]) }));
}

/** The words a Time Tracker entry for each meal is named with ("Dinner", "Eating lunch", "Evening snack"…). */
const MEAL_WORDS: Record<string, RegExp> = {
  'Early morning': /\bearly[- ]morning\b/i, 'Pre-workout meal': /\bpre[- ]?workout\b/i, 'Post-workout meal': /\bpost[- ]?workout\b/i,
  Breakfast: /\bbreakfast\b/i, Lunch: /\blunch\b/i, 'Afternoon ~ Evening mid': /\b(snack|evening (tea|meal)|mid[- ]?meal)\b/i,
  Dinner: /\b(dinner|supper)\b/i, Night: /\b(night (meal|snack)|late[- ]night (meal|snack))\b/i,
  'Late night': /\blate[- ]night\b/i,
};
/**
 * ⏱️ When a meal started, from the Time Tracker: that day's entry (or the running timer) named for it, e.g. a "Dinner"
 * timer started at 8:40 PM gives the Food logger's dinner 20:40. The latest one that day; '' if there's none.
 */
export function mealTimeFromTracker(tt: any[], run: any, date: string, meal: string): string {
  const re = MEAL_WORDS[meal];
  if (!re || !date) return '';
  const starts = tt.filter((r) => r?.date === date && re.test(String(r.task || ''))).map((r) => String(r.start || '').slice(0, 5));
  if (run?.start && re.test(String(run.task || ''))) {
    const s = new Date(run.start), d = `${s.getFullYear()}-${String(s.getMonth() + 1).padStart(2, '0')}-${String(s.getDate()).padStart(2, '0')}`;
    if (d === date) starts.push(`${String(s.getHours()).padStart(2, '0')}:${String(s.getMinutes()).padStart(2, '0')}`);
  }
  return starts.filter((x) => /^\d{2}:\d{2}$/.test(x)).sort().pop() || '';
}
