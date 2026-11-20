/**
 * 🍽️ An expense under Diet › Dine out is also a meal you ate: its Food logger entry, with the same date and time, what
 * you had (the expense's name, or its dishes), the meal of the day from the time, Outside, and who made it (its brand, else who was paid).
 */
import { MEAL_SLOTS } from './meals';

const label = (k: string) => MEAL_SLOTS.find(([x]) => x === k)?.[1] || 'Lunch';
/** The meal of the day for a time: breakfast till 11, lunch till 4, the evening snack till 7, dinner till 11, then night. */
export const mealAtTime = (hhmm: string) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(hhmm || ''));
  if (!m) return label('lunch');
  const h = +m[1];
  return label(h < 5 ? 'night' : h < 11 ? 'breakfast' : h < 16 ? 'lunch' : h < 19 ? 'mid' : h < 23 ? 'dinner' : 'night');
};
export const isDineOut = (r: any) => r?.share !== 'Work' && /dine\s*out/i.test(String(r?.cat || ''));

/** The Food logger entry for a Dine out expense; null when it isn't one, or has no name. */
export function dineOutMeal(r: any, now = new Date()) {
  const food = String(r?.desc || '').trim();
  if (!isDineOut(r) || !food) return null;
  const time = /^\d{1,2}:\d{2}/.test(String(r.time || '')) ? String(r.time).slice(0, 5) : '';
  return {
    id: now.getTime() + 1, date: r.date || now.toISOString().slice(0, 10), meal: mealAtTime(time || `${now.getHours()}:${now.getMinutes()}`),
    ...(time ? { time } : {}), food: [food], source: 'Outside', fromExp: r.id, created: now.toISOString(),
    // 👨‍🍳 made by: the expense's brand (who made it), else who was paid (the restaurant)
    ...(String(r.brand || r.merch || '').trim() ? { madeBy: String(r.brand || r.merch).trim() } : {}),
  };
}
