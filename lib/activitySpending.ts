import { type Activity, type Lists, norm, ACTIVITY_SCHEDULE_KEYS } from './activityList';
import { habLink, minsOf, schLink } from './timerCore';

/** Find records linked to a named activity across its schedule, habit and Activity list uses. */
export function activitySpendingLinks(activity: Activity, lists: Lists) {
  const timerLinks = new Set<string>();
  const mainSchedules = new Map<string, string>();
  const mainScheduleIds = new Set<string>();
  const subSchedules = new Set<string>();
  const habitIds = new Set<string>();
  const budgetIds = new Set<string>();
  const budgetUses = (row: any) => {
    for (const link of [row.uses ?? []].flat().map(String)) {
      if (link.startsWith('bud:')) budgetIds.add(link.slice(4));
    }
  };
  const habits = lists.hab || [];
  const addHabit = (habit: any) => {
    habitIds.add(String(habit.id));
    timerLinks.add(habLink(habit));
  };

  for (const row of lists.act || []) {
    if (norm(row.name) !== activity.key) continue;
    timerLinks.add(`act:${row.id}`);
    budgetUses(row);
  }
  for (const skill of lists.sk || []) {
    if (skill.arch || norm(skill.title) !== activity.key) continue;
    timerLinks.add(`sk:${skill.id}`);
    budgetUses(skill);
  }
  for (const habit of habits) {
    if (norm(habit.name) !== activity.key) continue;
    addHabit(habit);
    budgetUses(habit);
  }
  for (const k of ACTIVITY_SCHEDULE_KEYS) {
    for (const row of lists[k] || []) {
      const link = schLink(k, row);
      if (norm(row.title) === activity.key) {
        mainSchedules.set(link, activity.key);
        mainScheduleIds.add(String(row.id));
        budgetUses(row);
      }
      if (!Array.isArray(row.sub)) continue;
      for (const step of row.sub) {
        if (norm(step?.t) !== activity.key) continue;
        subSchedules.add(link);
        budgetUses(step);
        for (const id of [step.b ?? []].flat().map(String).filter(Boolean)) budgetIds.add(id);
      }
    }
  }
  for (const habit of habits) {
    if (habit.sch != null && mainScheduleIds.has(String(habit.sch))) addHabit(habit);
  }

  const matchesTime = (entry: any) => {
    const link = String(entry.todoId ?? '');
    const task = norm(entry.task);
    if (!link) return task === activity.key;
    if (timerLinks.has(link)) return true;
    const sub = /^(sch(?:i|o|a|s|os|sn|t)?|workScheduleActivity)sub:([^:]+):(.*)$/.exec(link);
    if (sub) {
      try { return norm(decodeURIComponent(sub[3])) === activity.key; }
      catch { return false; }
    }
    const title = mainSchedules.get(link);
    if (title && (task === title || !task.includes(' › '))) return true;
    // Older Time Tracker entries stored a sub-activity against its parent schedule link.
    return subSchedules.has(link) && task.endsWith(` › ${activity.key}`) && task !== title;
  };
  return { matchesTime, habitIds, budgetIds };
}

export const activityMinutes = (entry: any) => Math.max(0, minsOf(entry) || 0);
