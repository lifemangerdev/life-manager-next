import { DAYS } from './util';
import { planSummary } from './dishes';

// 🏋️ a pre-workout meal between early morning and breakfast, and a post-workout one right after it
export const MEAL_SLOTS: [string, string][] = [['early', 'Early morning'], ['pre', 'Pre-workout meal'], ['post', 'Post-workout meal'], ['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['mid', 'Afternoon ~ Evening mid'], ['dinner', 'Dinner'], ['night', 'Night']];

/** What the weekly meal plan says for a date, in meal order. The plan repeats each week, so days already gone show nothing: it can't say what was planned then. */
export function mealsOn(d: string, plan: any, from: string): { slot: string; food: string }[] {
  if (d < from) return [];
  const day = plan?.[DAYS[(new Date(d + 'T12:00').getDay() + 6) % 7]] || {};
  return MEAL_SLOTS.filter(([k]) => day[k]).map(([k, slot]) => ({ slot, food: planSummary(day[k]) }));
}
