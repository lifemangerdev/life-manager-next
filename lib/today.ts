import { budgetEmi, budgetEmiAmount, budgetPayType } from './budgetEmi';

/*
 * "What needs me today?": tasks, bills, birthdays, renewals and follow-ups in one list, plus the weekly review.
 * Plain functions of the data, so they can be tested. Dates are ISO (yyyy-mm-dd); `today` comes from the caller.
 */
export type NeedKind = 'task' | 'bill' | 'birthday' | 'renewal' | 'followup';
export type Need = { key: string; kind: NeedKind; k: string; id: any; ic: string; title: string; detail: string; date: string; days: number; go: [string, string] };
type List = (k: string) => any[];

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dayMs = 864e5;
const toUtc = (iso: string) => new Date(`${iso}T00:00:00Z`).getTime();
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => iso(toUtc(d) + n * dayMs);
export const daysBetween = (from: string, to: string) => Math.round((toUtc(to) - toUtc(from)) / dayMs);
const clampDay = (y: number, m: number, d: number) => iso(Date.UTC(y, m, Math.min(d, new Date(Date.UTC(y, m + 1, 0)).getUTCDate())));

/** The next date a monthly / quarterly / yearly budget falls on, today included; '' when it has no date set. */
export function nextBudgetDate(b: any, today: string) {
  const day = Math.round(+b.mday || 0);
  if (day < 1) return '';
  const [y, m] = today.split('-').map(Number);
  for (let i = 0; i < 25; i++) {
    const mi = m - 1 + i, yr = y + Math.floor(mi / 12), mo = mi % 12;
    if (b.rec === 'Quarterly' && mo % 3 !== 0) continue;
    if (b.rec === 'Yearly' && MONTHS[mo] !== b.ymon) continue;
    if (!['Monthly', 'Quarterly', 'Yearly'].includes(b.rec)) return '';
    const d = clampDay(yr, mo, day);
    if (d >= today) return d;
  }
  return '';
}

/** How often to stay in touch, in days. */
export const FOLLOW_EVERY: Record<string, number> = { 'Every week': 7, 'Every 2 weeks': 14, 'Every month': 30, 'Every 3 months': 91, 'Every 6 months': 182, 'Every year': 365 };
/** When a contact is due a follow-up: its own date, else the last time you spoke plus how often; '' when not set. */
export function followDue(c: any, today: string) {
  if (c.arch) return '';
  if (c.followOn) return c.followOn;
  const every = FOLLOW_EVERY[c.followEvery];
  if (!every) return '';
  return c.last ? addDays(c.last, every) : today;
}

const BILL_DAYS = 3, SUB_DAYS = 7, RENEW_DAYS = 30, BIRTHDAY_DAYS = 3;
// documents with an expiry date: [list, field, name]
const EXPIRING: [string, string, (r: any) => string][] = [['cdoc', 'expd', (r) => r.title || 'Document'], ['psp', 'expd', () => 'Passport'], ['dlc', 'valid', (r) => r.kind || 'Driving Licence']];
const inDays = (n: number) => (n < 0 ? `${-n} day${n === -1 ? '' : 's'} ago` : n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`);

/** Documents and subscriptions running out soon (or already expired), soonest first. */
export function renewals(list: List, today: string, keep: (k: string, r: any) => boolean = () => true): Need[] {
  const out: Need[] = [];
  EXPIRING.forEach(([k, n, name]) => list(k).forEach((r) => {
    const date = r[n];
    if (!date || !keep(k, r)) return;
    const days = daysBetween(today, date);
    if (days <= RENEW_DAYS) out.push({ key: `${k}-${r.id}`, kind: 'renewal', k, id: r.id, ic: '📄', title: name(r), detail: days < 0 ? `Expired ${inDays(days)}` : `Expires ${inDays(days)}`, date, days, go: ['docs', 'x'] });
  }));
  list('bud').forEach((b) => {
    if (!b.sw || b.arch || budgetPayType(b) === 'Free' || !keep('bud', b)) return;
    const emi = budgetEmi(b, list('exp'));
    if (emi && emi.left === 0) return;
    const date = nextBudgetDate(b, today);
    if (!date) return;
    const days = daysBetween(today, date);
    if (days <= SUB_DAYS) out.push({ key: `sub-${b.id}`, kind: 'renewal', k: 'bud', id: b.id, ic: '💻', title: b.name || 'Subscription', detail: `Renews ${inDays(days)}`, date, days, go: ['fin', 'budget'] });
  });
  return out.sort((a, b) => a.days - b.days);
}

/** Everything that needs you today, most overdue first. `keep` applies the Personal / Work switch. */
export function needsToday(list: List, today: string, keep: (k: string, r: any) => boolean = () => true): Need[] {
  const out: Need[] = [];
  list('todo').forEach((t) => {
    if (t.status === 'Completed' || t.done || !keep('todo', t)) return;
    // 📌🚨 important and urgent: it needs you today whatever its due date (it's a "do first")
    const first = !!t.important && !!t.urgent;
    if (!first && (!t.due || t.due > today)) return;
    const days = t.due ? daysBetween(today, t.due) : 0;
    const flag = first ? '📌🚨 Important & urgent' : '';
    const when = !t.due ? '' : days < 0 ? `Overdue, due ${inDays(days)}` : days > 0 ? `Due ${inDays(days)}` : t.dueT ? `Due today at ${t.dueT}` : 'Due today';
    // a task's icon isn't ✅: it isn't done yet
    out.push({ key: `todo-${t.id}`, kind: 'task', k: 'todo', id: t.id, ic: days < 0 ? '⏰' : first ? '🚨' : '📋', title: t.text || 'Task', detail: [flag, when].filter(Boolean).join(' · '), date: t.due || today, days: first && days > 0 ? 0 : days, go: ['todo', 'x'] });
  });
  list('bud').forEach((b) => {
    if (b.sw || b.arch || budgetPayType(b) === 'Free' || !keep('bud', b)) return;
    const emi = budgetEmi(b, list('exp'));
    if (emi && emi.left === 0) return;
    const date = nextBudgetDate(b, today);
    if (!date) return;
    const days = daysBetween(today, date);
    if (days > BILL_DAYS) return;
    // already paid for this date: an expense linked to it in the days around
    if (list('exp').some((e) => String(e.bud) === String(b.id) && e.date && Math.abs(daysBetween(e.date, date)) <= 7)) return;
    const billAmt = emi ? budgetEmiAmount(b) : (+b.lim || 0);
    out.push({ key: `bill-${b.id}`, kind: 'bill', k: 'bud', id: b.id, ic: '💸', title: b.name || 'Bill', detail: `Due ${inDays(days)}${billAmt ? ` · ₹${Math.round(billAmt).toLocaleString('en-IN')}` : ''}`, date, days, go: ['fin', 'budget'] });
  });
  list('con').forEach((c) => {
    if (c.arch || c.died || !keep('con', c)) return;
    if (c.bday) {
      const [, mm, dd] = String(c.bday).split('-');
      if (mm && dd) {
        const y = +today.slice(0, 4);
        let date = `${y}-${mm}-${dd}`;
        if (date < today) date = `${y + 1}-${mm}-${dd}`;
        const days = daysBetween(today, date);
        if (days <= BIRTHDAY_DAYS) out.push({ key: `bday-${c.id}`, kind: 'birthday', k: 'con', id: c.id, ic: '🎂', title: c.name || 'Contact', detail: `Birthday ${inDays(days)}`, date, days, go: ['rel', 'contacts'] });
      }
    }
    const due = followDue(c, today);
    if (due && due <= today) {
      const days = daysBetween(today, due);
      out.push({ key: `follow-${c.id}`, kind: 'followup', k: 'con', id: c.id, ic: '📞', title: c.name || 'Contact', detail: c.last ? `Follow up · last spoke ${inDays(daysBetween(today, c.last))}` : 'Follow up', date: due, days, go: ['rel', 'contacts'] });
    }
  });
  out.push(...renewals(list, today, keep));
  return out.sort((a, b) => a.days - b.days || a.title.localeCompare(b.title));
}

export type WeekReview = { from: string; spent: number; spentBefore: number; tasksDone: number; tasksMissed: number; habitsKept: number; habitsDue: number; toContact: number };
/** The last 7 days. `habitDue(h, date)` says whether a habit falls on a date. */
export function weeklyReview(list: List, today: string, habitDue: (h: any, d: string) => boolean, keep: (k: string, r: any) => boolean = () => true): WeekReview {
  const from = addDays(today, -6), before = addDays(today, -13);
  const sum = (a: string, b: string) => list('exp').filter((e) => keep('exp', e) && e.date >= a && e.date <= b).reduce((n, e) => n + (+e.amt || 0), 0);
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  const todos = list('todo').filter((t) => keep('todo', t) && t.due && t.due >= from && t.due <= today);
  const done = (t: any) => t.status === 'Completed' || t.done;
  let habitsKept = 0, habitsDue = 0;
  list('hab').filter((h) => !h.arch && keep('hab', h)).forEach((h) => days.forEach((d) => {
    if (!habitDue(h, d)) return;
    habitsDue++;
    const v = (h.log || {})[d];
    if (v === 1 || v === true) habitsKept++;
  }));
  return {
    from, spent: sum(from, today), spentBefore: sum(before, addDays(from, -1)),
    tasksDone: todos.filter(done).length, tasksMissed: todos.filter((t) => !done(t) && t.due < today).length,
    habitsKept, habitsDue,
    toContact: list('con').filter((c) => keep('con', c) && followDue(c, today) && followDue(c, today) <= today).length,
  };
}
