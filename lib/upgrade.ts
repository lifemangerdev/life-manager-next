import { notADish, seedDishes } from './dishes';
import { backfillIncomeDebts } from './incomeDebts';
import { WORD_SUBJECTS } from './config';
import { FIN_CATS_KEY, PROD_CATS_KEY, seedFinCats, seedProdCats, withCatIcons, withProdIcons } from './categories';

export const withTodoStatus = (rows: any[]) => rows.map((r) => (r.status ? r : { ...r, status: r.done ? 'Completed' : 'Not started' }));
// activities and habits saved before they had a repeat: ticked days meant weekly, none meant every day
export const withRepeat = (rows: any[]) => rows.map((r) => (r.rec ? r : { ...r, rec: [].concat(r.days || []).length ? 'Weekly' : 'Daily' }));
export const REPEAT_KEYS = ['sch', 'schi', 'hab'];

/** Brings data saved by older versions of the app up to the current shape. */
export function upgrade(raw: any) {
  // Migrate profile details that used to live inside Settings
  if (!raw.me && raw.prof && (raw.prof.name || raw.prof.email || raw.prof.phone)) {
    raw.me = { name: raw.prof.name, email: raw.prof.email, phone: raw.prof.phone, cc: raw.prof.cc };
  }
  // Vendor people use the same relationship in Personal and Work; the side controls their view.
  if (Array.isArray(raw.con)) raw.con = raw.con.map((contact: any) => {
    if (!Object.prototype.hasOwnProperty.call(contact, 'personalVendor')) return contact;
    const { personalVendor, ...rest } = contact;
    return personalVendor ? { ...rest, bizRel: [...new Set([].concat(rest.bizRel || []).concat('Vendor' as never))] } : rest;
  });
  let nid = Date.now();
  // Snack became the Meal planner's own heading
  const MID = 'Afternoon ~ Evening mid';
  if (Array.isArray(raw.meal) && raw.meal.some((m: any) => m.meal === 'Snack')) raw.meal = raw.meal.map((m: any) => (m.meal === 'Snack' ? { ...m, meal: MID } : m));
  if (Array.isArray(raw.dish) && raw.dish.some((d: any) => [].concat(d.mtype || []).includes('Snack' as never))) raw.dish = raw.dish.map((d: any) => ({ ...d, mtype: [].concat(d.mtype || []).map((x: string) => (x === 'Snack' ? MID : x)) }));
  // Dishes started from what's been logged and planned
  if (raw.dish === undefined && (Array.isArray(raw.meal) || raw.mealPlan)) raw.dish = seedDishes(raw, nid + 1000);
  // "Fasting" typed in the Meal planner isn't a dish; one that picked up its own details is left alone
  if (Array.isArray(raw.dish) && raw.dish.some((d: any) => notADish(d.name) && !d.photo && !d.cal)) raw.dish = raw.dish.filter((d: any) => !(notADish(d.name) && !d.photo && !d.cal));
  // logins had one box for a username or an email: an email moves to its own
  const looksEmail = (v: any) => /^\S+@\S+\.\S+$/.test(String(v ?? '').trim());
  if (Array.isArray(raw.pw) && raw.pw.some((r: any) => !r.email && looksEmail(r.user))) raw.pw = raw.pw.map((r: any) => (!r.email && looksEmail(r.user) ? { ...r, email: String(r.user).trim(), user: '' } : r));
  // a debt's balance became worked out: what it stands at today is where existing ones start
  if (Array.isArray(raw.debt) && raw.debt.some((d: any) => d.orig === undefined)) raw.debt = raw.debt.map((d: any) => (d.orig === undefined ? { ...d, orig: +d.bal || 0 } : d));
  backfillIncomeDebts(raw);
  // goals had more statuses and a progress figure before: what's left is not started, in progress, completed
  const GOAL_STATUS: Record<string, string> = { Achieved: 'Completed', 'On hold': 'Not started', Dropped: 'Not started' };
  if (Array.isArray(raw.goal) && raw.goal.some((g: any) => GOAL_STATUS[g.status])) raw.goal = raw.goal.map((g: any) => (GOAL_STATUS[g.status] ? { ...g, status: GOAL_STATUS[g.status] } : g));
  // Staff: a finance category for business that's a business area too (the same name keeps the two linked); once, so it can be removed
  if (!raw.staffArea) {
    const isStaff = (c: any) => /^staff\b/i.test(String(c.name || ''));
    const inBiz = (Array.isArray(raw.bcat) ? raw.bcat : []).find(isStaff);
    const staff = inBiz || (Array.isArray(raw.fcat) ? raw.fcat : []).find(isStaff);
    // the link is with the finance categories for business, so one that's only a personal category joins those too
    if (staff && !inBiz && Array.isArray(raw.bcat) && raw.bcat.length) raw.bcat = [...raw.bcat, { id: nid++, name: staff.name, icon: staff.icon || '👥', subs: [] }];
    const areas = Array.isArray(raw.wcat) ? raw.wcat : [];
    if (staff) {
      if (!areas.some((c: any) => String(c.name || '').trim().toLowerCase() === String(staff.name).trim().toLowerCase())) raw.wcat = [...areas, { id: nid++, name: staff.name, icon: staff.icon || '👥', created: new Date().toISOString() }];
      raw.staffArea = true;
    }
  }
  // goals saved before they asked: one for a business or job is work
  if (Array.isArray(raw.goal) && raw.goal.some((g: any) => !g.share))
    raw.goal = raw.goal.map((g: any) => (g.share ? g : { ...g, share: [].concat(g.biz ?? []).filter(Boolean).length ? 'Work' : 'Personal' }));
  // the daily calorie goal used to share its name with the Goals list
  if (typeof raw.goal === 'number') { raw.calGoal = raw.goal; delete raw.goal; }
  // Finance categories start from the built-in list until the user edits them
  // Todo used a done checkbox before it had a status
  if (Array.isArray(raw.todo)) raw.todo = withTodoStatus(raw.todo);
  // sub-tasks and sub-habits used to be plain text inside their parent: they become full tasks / habits with a parent
  if (Array.isArray(raw.todo) && raw.todo.some((t: any) => Array.isArray(t.subtasks) && t.subtasks.length)) {
    raw.todo = raw.todo.flatMap((t: any) => {
      const kids = (Array.isArray(t.subtasks) ? t.subtasks : []).map((x: any) => ({
        id: nid++, text: x.text, parent: String(t.id), status: x.done ? 'Completed' : 'Not started', cat: t.cat, created: t.created || new Date().toISOString(),
      }));
      const { subtasks, ...rest } = t;
      return [rest, ...kids];
    });
  }
  if (Array.isArray(raw.hab) && raw.hab.some((h: any) => Array.isArray(h.subHabits) && h.subHabits.length)) {
    raw.hab = raw.hab.flatMap((h: any) => {
      const kids = (Array.isArray(h.subHabits) ? h.subHabits : []).map((x: any) => ({
        id: nid++, name: x.name, parent: String(h.id), log: x.log || {}, rec: h.rec || 'Daily', days: h.days || [], start: h.start || '', cat: h.cat || '', created: x.created || h.created || new Date().toISOString(),
      }));
      const { subHabits, ...rest } = h;
      return [rest, ...kids];
    });
  }
  // relationship sub-relations used to be text inside their category ("Parent › Mother", "🛒 Customer"): they become
  // categories of their own under it (a leading emoji becomes the icon), and contacts' relations follow the new names
  if (Array.isArray(raw.rcat) && raw.rcat.some((c: any) => Array.isArray(c.subs) && c.subs.length)) {
    const rows: any[] = [], moved: Record<string, string> = {};
    raw.rcat.forEach((c: any) => {
      const { subs, ...rest } = c;
      rows.push(rest);
      (Array.isArray(subs) ? subs : []).forEach((sub: any) => {
        let parent = rest, oldPath = String(rest.name), newPath = String(rest.name);
        String(sub).replace(/^\s*(?:↳|[→>])\s*/, '').split(/\s*›\s*/).filter(Boolean).forEach((part) => {
          const m = part.match(/^(\p{Extended_Pictographic}(?:\ufe0f|\u200d\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*)\s*(.+)$/u);
          const name = (m ? m[2] : part).trim(), icon = m ? m[1].trim() : '';
          oldPath += ' › ' + part; newPath += ' › ' + name;
          let row = rows.find((r) => String(r.parent || '') === String(parent.id) && String(r.name).trim().toLowerCase() === name.toLowerCase());
          if (!row) { row = { id: nid++, name, icon, parent: String(parent.id), created: new Date().toISOString() }; rows.push(row); }
          if (oldPath !== newPath) moved[oldPath] = newPath;
          parent = row;
        });
      });
    });
    raw.rcat = rows;
    if (Object.keys(moved).length && Array.isArray(raw.con)) raw.con = raw.con.map((c: any) => (Array.isArray(c.rel) && c.rel.some((v: any) => moved[v]) ? { ...c, rel: c.rel.map((v: any) => moved[v] || v) } : c));
  }
  // relationship categories split into Personal and Professional: what was under "Professional" (Customer, Vendor, Team…)
  // becomes Professional main categories, and contacts get a side and keep professional relations apart (`prel`)
  if (Array.isArray(raw.rcat) && raw.rcat.some((r: any) => !r.parent && !r.side)) {
    const pro = raw.rcat.find((r: any) => !r.parent && String(r.name).trim().toLowerCase() === 'professional');
    raw.rcat = raw.rcat.filter((r: any) => r !== pro).map((r: any) => {
      if (pro && String(r.parent || '') === String(pro.id)) return { ...r, parent: '', side: 'Professional' };
      return r.parent || r.side ? r : { ...r, side: 'Personal' };
    });
  }
  if (Array.isArray(raw.con) && raw.con.some((c: any) => !c.side)) {
    raw.con = raw.con.map((c: any) => {
      if (c.side) return c;
      const all: string[] = (Array.isArray(c.rel) ? c.rel : []).map(String);
      const isPro = (v: string) => /^professional(\s*›|$)/i.test(v.trim());
      const rel = all.filter((v) => !isPro(v));
      const prel = [...new Set([...(Array.isArray(c.prel) ? c.prel : []), ...all.filter(isPro).map((v) => v.replace(/^professional\s*›?\s*/i, '')).filter(Boolean)])];
      const pro = ([] as any[]).concat(c.biz ?? []).filter(Boolean).length > 0 || all.some(isPro), personal = rel.length > 0 || !pro;
      return { ...c, rel, prel, side: pro && personal ? 'Both' : pro ? 'Professional' : 'Personal' };
    });
  }
  // a professional-only contact doesn't keep a personal relation (the form used to save one it had hidden)
  if (Array.isArray(raw.con) && raw.con.some((c: any) => c.side === 'Professional' && Array.isArray(c.rel) && c.rel.length))
    raw.con = raw.con.map((c: any) => (c.side === 'Professional' && Array.isArray(c.rel) && c.rel.length ? { ...c, rel: [] } : c));
  // backups became daily (kept 7 days) on 2026-10-30: a schedule saved before that switches to every day, once
  if (raw.bak && typeof raw.bak === 'object' && !raw.bak.daily7) raw.bak = { ...raw.bak, freq: 'daily', daily7: true };
  // logins got Related to on 2026-10-30: one in the Work category, or for a business or job, starts as Work
  if (Array.isArray(raw.pw) && raw.pw.some((r: any) => !r.share))
    raw.pw = raw.pw.map((r: any) => (r.share ? r : { ...r, share: r.pcat === 'Work' || /^(biz|wk):/.test(String(r.brand || '')) ? 'Work' : 'Personal' }));
  // Software's Downloaded became one tick per platform on 2026-10-30: one already downloaded starts ticked on each of its platforms
  if (Array.isArray(raw.sw) && raw.sw.some((s: any) => s.stock && s.dlm === undefined && s.dld === undefined))
    raw.sw = raw.sw.map((s: any) => (s.stock && s.dlm === undefined && s.dld === undefined ? { ...s, dlm: [].concat(s.plat || []).includes('Mobile application' as never), dld: [].concat(s.plat || []).includes('Desktop application' as never) } : s));
  // the Budget form saved an ingredient's empty macros as the number 0 (until 2026-11-24): those become empty, once
  // (a 0 typed on the ingredient page is saved as the text '0' and stays)
  if (!raw.macroBlank) {
    const N = ['nPer', 'nCal', 'nPro', 'nCarb', 'nFat', 'nFib'];
    if (Array.isArray(raw.bud)) raw.bud = raw.bud.map((b: any) => (N.some((k) => b[k] === 0) ? { ...b, ...Object.fromEntries(N.filter((k) => b[k] === 0).map((k) => [k, ''])) } : b));
    raw.macroBlank = true;
  }
  REPEAT_KEYS.forEach((k) => { if (Array.isArray(raw[k])) raw[k] = withRepeat(raw[k]); });
  // workout plan / log: the old shared "sets × reps / duration" text becomes separate sets, reps and duration (or notes)
  ['wp', 'wl'].forEach((k) => {
    if (!Array.isArray(raw[k]) || !raw[k].some((r: any) => typeof r.det === 'string')) return;
    raw[k] = raw[k].map((r: any) => {
      if (typeof r.det !== 'string') return r;
      const { det, ...rest } = r;
      const t = det.trim(), out: any = { ...rest };
      const sr = t.match(/^(\d+)\s*(?:x|×|\*|sets?\s*(?:of)?)\s*(\d+)\s*(?:reps?)?$/i);
      const mins = t.match(/^(\d+(?:\.\d+)?)\s*(?:m|min|mins|minutes?)$/i);
      if (sr) { out.sets = +sr[1]; out.reps = +sr[2]; }
      else if (mins) { if (k === 'wp') out.dur = +mins[1]; else if (!out.min) out.min = +mins[1]; else out.notes = [t, out.notes].filter(Boolean).join(' · '); }
      else if (t) out.notes = [t, out.notes].filter(Boolean).join(' · ');
      return out;
    });
  });
  // skills: the old free-text "Course / certificate" links to the course of that name, or becomes the certificate
  if (Array.isArray(raw.sk) && raw.sk.some((r: any) => typeof r.course === 'string')) {
    const courses = Array.isArray(raw.crs) ? raw.crs : [];
    raw.sk = raw.sk.map((r: any) => {
      if (typeof r.course !== 'string') return r;
      const { course, ...rest } = r;
      const c = courses.find((x: any) => String(x.title || '').trim().toLowerCase() === course.trim().toLowerCase());
      return c ? { ...rest, from: [`crs:${c.id}`] } : course.trim() ? { ...rest, cert: rest.cert || course.trim() } : rest;
    });
  }
  if (Array.isArray(raw.sk) && raw.sk.some((r: any) => r.crs)) {
    raw.sk = raw.sk.map((r: any) => { if (!r.crs) return r; const { crs, ...rest } = r; return { ...rest, from: [...new Set([...[].concat(rest.from || []), `crs:${crs}`])] }; });
  }
  // schedule checklists were briefly kept in Notes: they're the Sub field now, and Notes is plain text again
  ['sch', 'schi'].forEach((k) => {
    if (Array.isArray(raw[k]) && raw[k].some((r: any) => Array.isArray(r.notes)))
      raw[k] = raw[k].map((r: any) => (Array.isArray(r.notes) ? { ...r, sub: r.notes, notes: '' } : r));
  });
  // old combined measurements (phy) become the yearly height and weekly weight logs: every weight, the latest height of each year
  if (Array.isArray(raw.phy) && raw.phy.length && !raw.ht && !raw.wt) {
    const byYear: Record<string, any> = {};
    raw.phy.forEach((x: any) => { const y = String(x.date || '').slice(0, 4); if (x.h && (!byYear[y] || x.date > byYear[y].date)) byYear[y] = x; });
    raw.ht = Object.values(byYear).map((x: any) => ({ id: x.id, date: x.date, h: x.h, created: x.created }));
    raw.wt = raw.phy.filter((x: any) => x.w).map((x: any) => ({ id: x.id, date: x.date, w: x.w, created: x.created }));
  }
  raw[FIN_CATS_KEY] = Array.isArray(raw[FIN_CATS_KEY]) ? withCatIcons(raw[FIN_CATS_KEY]) : seedFinCats();
  raw[PROD_CATS_KEY] = Array.isArray(raw[PROD_CATS_KEY]) ? withProdIcons(raw[PROD_CATS_KEY]) : seedProdCats();
  if (!Array.isArray(raw.wsub)) raw.wsub = WORD_SUBJECTS.map((name, i) => ({ id: i + 1, name }));
  return raw;
}
