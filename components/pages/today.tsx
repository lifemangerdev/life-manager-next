'use client';
import { useContext, useState } from 'react';
import { useStore } from '@/lib/store';
import { useScope } from '@/lib/scope';
import { C, inScope } from '@/lib/config';
import { Need, needsToday, renewals, weeklyReview } from '@/lib/today';
import { money, today } from '@/lib/util';
import { NavCtx } from '@/lib/navigation';
import { occursOn } from './planner';

const SHOWN = 8;

/** Overview's first answer: what needs you today, across tasks, bills, birthdays, renewals and follow-ups. */
export function NeedsToday() {
  const { list, patch } = useStore();
  const scope = useScope();
  const nav = useContext(NavCtx);
  const [all, setAll] = useState(false);
  const t0 = today();
  const keep = (k: string, r: any) => !C[k] || inScope(C[k], r, scope);
  const items = needsToday(list, t0, keep);
  const shown = all ? items : items.slice(0, SHOWN);
  const act = (x: Need) => {
    if (x.kind === 'task') return <button type="button" className="fclear" onClick={() => patch('todo', x.id, { status: 'Completed', done: true, edited: new Date().toISOString() })}>✓ Done</button>;
    if (x.kind === 'followup') return <button type="button" className="fclear" onClick={() => patch('con', x.id, { last: t0, followOn: '', edited: new Date().toISOString() })}>✓ Spoke today</button>;
    return null;
  };
  return (
    <section className="card today" aria-label="What needs you today">
      <h3>🎯 Needs you today{items.length ? ` (${items.length})` : ''}</h3>
      {items.length ? (
        <ul>
          {shown.map((x) => (
            <li key={x.key} className={x.days < 0 ? 'late' : ''}>
              <button type="button" className="today-go" onClick={() => nav(x.go[0], x.go[1])}>
                <span aria-hidden="true">{x.ic}</span>
                <span><b>{x.title}</b><small>{x.detail}</small></span>
              </button>
              {act(x)}
            </li>
          ))}
        </ul>
      ) : <p className="mu" style={{ margin: 0 }}>Nothing due. Tasks, bills, birthdays, renewals and follow-ups will show here.</p>}
      {items.length > SHOWN ? <button type="button" className="fclear" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${items.length}`}</button> : null}
    </section>
  );
}

/** A short look back over the last 7 days. */
export function WeeklyReview() {
  const { list } = useStore();
  const scope = useScope();
  const nav = useContext(NavCtx);
  const keep = (k: string, r: any) => !C[k] || inScope(C[k], r, scope);
  const r = weeklyReview(list, today(), occursOn, keep);
  const diff = r.spent - r.spentBefore;
  return (
    <details className="card weekrev">
      <summary>📅 Weekly review <span className="mu">· last 7 days</span></summary>
      <dl>
        <div><dt>💸 Money spent</dt><dd>{money(r.spent)}<small>{r.spentBefore || r.spent ? `${money(Math.abs(diff))} ${diff > 0 ? 'more' : diff < 0 ? 'less' : 'change'} than the week before` : 'Nothing logged'}</small></dd></div>
        <div><dt>🔁 Habits kept</dt><dd>{r.habitsKept} of {r.habitsDue}<small>{r.habitsDue ? `${Math.round((r.habitsKept / r.habitsDue) * 100)}%` : 'None due'}</small></dd></div>
        <div><dt>✅ Tasks</dt><dd>{r.tasksDone} done<small>{r.tasksMissed} missed</small></dd></div>
        <div><dt>📞 People to contact</dt><dd>{r.toContact}<small>{r.toContact ? <button type="button" className="fclear" onClick={() => nav('rel', 'contacts')}>Open contacts</button> : 'All caught up'}</small></dd></div>
      </dl>
    </details>
  );
}

const ALERT_KEY = 'lifemgr-renewal-alert';
/** Once a day, a nudge when something expires within a week. */
export function RenewalAlert() {
  const { list } = useStore();
  const nav = useContext(NavCtx);
  const t0 = today();
  const [gone, setGone] = useState(() => { try { return localStorage.getItem(ALERT_KEY) === t0; } catch { return false; } });
  const soon = renewals(list, t0).filter((x) => x.days <= 7);
  if (gone || !soon.length) return null;
  const close = () => { setGone(true); try { localStorage.setItem(ALERT_KEY, t0); } catch {} };
  return (
    <p role="status" className="card renew-alert">
      ⏳ <b>{soon[0].title}</b> {soon[0].detail.toLowerCase()}{soon.length > 1 ? ` and ${soon.length - 1} more` : ''}.
      <button type="button" className="fclear" onClick={() => { nav(soon[0].go[0], soon[0].go[1]); close(); }}>Open</button>
      <button type="button" className="x" aria-label="Dismiss" onClick={close}>✕</button>
    </p>
  );
}
