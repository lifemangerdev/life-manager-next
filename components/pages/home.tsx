'use client';
import { ReactNode, createContext, useContext, useEffect, useState } from 'react';
import { festivalOn, FIXED_DAYS, MOVING_FESTIVALS, todoOpen } from '@/lib/config';
import { budgetSpent } from './finance';
import { Running } from './timer';
import { useBody } from './health';
import { Weather } from '../Weather';
import { usePhotos, useStore } from '@/lib/store';
import { cm, daysUntilAnnual, ld, money, sumOf, today, todayName, ym, fmtDate, fmtTime } from '@/lib/util';
import { activeHabits, hDone, dayItems, occursOn, openJournalEntry } from './planner';

export const NavCtx = createContext<(tab: string, sub: string) => void>(() => {});

/**
 * Overview card; with `go` the whole card opens that page, without it the card is static (its rows can hold their own buttons).
 * A row with no value (`[label]`) is a divider heading.
 */
export function HomeCard({ go, icon, title, rows }: { go?: string; icon: string; title: string; rows: ([string, ReactNode] | [string])[] }) {
  const nav = useContext(NavCtx);
  const body = (
    <>
      <h3>{icon} {title}</h3>
      {rows.map((r, i) => (r.length === 1
        ? <div className="hc-div" key={i}>{r[0]}</div>
        : <div className="row" key={i}><span className="mu">{r[0]}</span><b>{r[1]}</b></div>))}
    </>
  );
  if (!go) return <div className="hc static">{body}</div>;
  const [t, s] = go.split(':');
  return <button className="hc" onClick={() => nav(t, s)}>{body}</button>;
}

const red = (v: ReactNode, cond: boolean) => (cond ? <span style={{ color: 'var(--rd)' }}>{v}</span> : v);

const fmtDay = (iso: string) => fmtDate(iso);

/** The date `days` days or `years` years before today (29 Feb falls back to 28 Feb in non-leap years). */
const daysAgo = (days: number) => { const d = new Date(); d.setDate(d.getDate() - days); return ld(d); };
const yearsAgo = (years: number) => {
  const d = new Date(), y = d.getFullYear() - years, m = d.getMonth();
  return ld(new Date(y, m, Math.min(d.getDate(), new Date(y, m + 1, 0).getDate())));
};
/** A month back on the same day (31 Mar → 28 / 29 Feb). */
const monthsAgo = (months: number) => {
  const d = new Date(), y = d.getFullYear(), m = d.getMonth() - months;
  return ld(new Date(y, m, Math.min(d.getDate(), new Date(y, m + 1, 0).getDate())));
};
// the Words card: words learned on these days
const WORD_BACK: [string, () => string][] = [
  ['Today', () => daysAgo(0)], ['7 days ago', () => daysAgo(7)], ['1 month ago', () => monthsAgo(1)], ['1 year ago', () => yearsAgo(1)], ['5 years ago', () => yearsAgo(5)],
];
const JR_BACK: [string, () => string][] = [
  ['Today', () => daysAgo(0)], ['7 days ago', () => daysAgo(7)], ['30 days ago', () => daysAgo(30)],
  ['1 year ago', () => yearsAgo(1)], ['5 years ago', () => yearsAgo(5)], ['10 years ago', () => yearsAgo(10)], ['20 years ago', () => yearsAgo(20)],
];
/** First few words of a journal entry, as plain text. */
const jrSnippet = (r: any) => {
  const t = (r.html ? r.html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"') : String(r.text || '')).replace(/\s+/g, ' ').trim();
  return t ? (t.length > 32 ? t.slice(0, 31) + '…' : t) : r.photo ? '📷 Photo' : '✓ Written';
};

/** Photos taken on today's date in earlier years ("2 years ago · 24 Oct 2024"). */
function OnThisDay({ photos }: { photos: any[] | null }) {
  const nav = useContext(NavCtx);
  const [open, setOpen] = useState<any>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  if (!photos || !photos.length) return null;
  const t = today(), y = +t.slice(0, 4);
  const days = [t.slice(5)];
  // in a non-leap year, 29 Feb photos show up on 28 Feb
  if (days[0] === '02-28' && !(y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0))) days.push('02-29');
  const mem = photos
    .filter((p) => p.date && days.includes(p.date.slice(5)) && +p.date.slice(0, 4) < y)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  const ago = (d: string) => { const n = y - +d.slice(0, 4); return n === 1 ? '1 year ago' : `${n} years ago`; };
  return (
    <div className="card otd">
      <div className="otd-hd">
        <h3>📸 On this day</h3>
        <button className="lk" onClick={() => nav('photos', 'x')}>All photos →</button>
      </div>
      {mem.length ? (
        <div className="pg">
          {mem.map((p) => (
            <button key={p.id} className="th" title={p.caption || fmtDay(p.date)} onClick={() => setOpen(p)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.th || p.data || p.url} alt={p.caption || `Photo from ${fmtDay(p.date)}`} referrerPolicy="no-referrer" />
              <span><b>{ago(p.date)}</b> · {fmtDay(p.date)}</span>
            </button>
          ))}
        </div>
      ) : (
        <p className="mu" style={{ margin: 0 }}>No photos from {new Date(t + 'T12:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })} in earlier years — they’ll show up here on this date.</p>
      )}
      {open ? (
        <div className="lbw">
          <button className="lbk" aria-label="Close" onClick={() => setOpen(null)} />
          <div className="lbp">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={open.data || open.url || open.th} alt={open.caption || ''} referrerPolicy="no-referrer" />
            <p><b>{ago(open.date)}</b> · {fmtDay(open.date)} · 📁 {open.album}</p>
            {open.caption ? <p>{open.caption}</p> : null}
            <button className="btn" onClick={() => setOpen(null)}>Close</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function Home() {
  const { S, list } = useStore();
  const { photos } = usePhotos();
  const nav = useContext(NavCtx);
  const t = today(), m = cm();
  const goal = S.goal || 2000;
  const kcal = sumOf(list('meal'), 'cal', (r) => r.date === t);
  const inc = sumOf(list('inc'), 'amt', (r) => ym(r.date) === m);
  const exp = sumOf(list('exp'), 'amt', (r) => ym(r.date) === m);
  const nw = sumOf(list('inv'), 'val') + sumOf(list('bank'), 'bal') - sumOf(list('debt'), 'bal');
  const tl = sumOf(list('bud'), 'lim');
  const used = list('bud').reduce((a: number, b: any) => a + budgetSpent(b, list('exp'), list('bud')), 0);
  const body = useBody();
  const td = todayName();
  const plan = list('wp').filter((r: any) => r.day === td).map((r: any) => r.ex).join(', ');
  const open = list('todo').filter(todoOpen);
  const evs = list('ev').filter((e: any) => e.date >= t).sort((a: any, b: any) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || ''))).slice(0, 3);
  // today's & tomorrow's birthdays, anniversaries and first-met dates (no birthdays for people who've passed away)
  const relDays: [string, ReactNode][] = [];
  ([['bday', '🎂 Birthday'], ['anniv', '💍 Marriage anniversary'], ['died', '🕊️ Death anniversary'], ['met', '👋 First met']] as const).forEach(([n, l]) =>
    [0, 1].forEach((d) => {
      const who = list('con').filter((c: any) => c[n] && !(n === 'bday' && c.died) && daysUntilAnnual(c[n]) === d).map((c: any) => c.name);
      if (who.length) relDays.push([`${l} ${d ? 'tomorrow' : 'today'}`, who.join(', ')]);
    }));
  const job = list('wk').find((j: any) => !j.end);
  const dob = S.me && S.me.dob;
  const lifeDay = dob ? Math.round((new Date(t).getTime() - new Date(dob).getTime()) / 864e5) : -1;
  const dobDate = dob ? new Date(dob + 'T12:00') : null;
  const todayDate = new Date(t + 'T12:00');
  const lifeMonthsPassed = dobDate
    ? Math.max(0, (todayDate.getFullYear() - dobDate.getFullYear()) * 12 + todayDate.getMonth() - dobDate.getMonth() - (todayDate.getDate() < dobDate.getDate() ? 1 : 0))
    : 0;
  // days left until the birthday that reaches the life expectancy set in Settings (whole and fractional years)
  const lifeYrs = +(S.prof && S.prof.lifeExp) || 80;
  const lifeEnd = dob ? new Date(dob + 'T12:00') : null;
  if (lifeEnd) { lifeEnd.setFullYear(lifeEnd.getFullYear() + Math.floor(lifeYrs)); lifeEnd.setDate(lifeEnd.getDate() + Math.round((lifeYrs % 1) * 365.25)); }
  const lifeLeft = lifeEnd ? Math.round((lifeEnd.getTime() - new Date(t + 'T12:00').getTime()) / 864e5) : 0;
  // whole calendar months until then
  const tD = new Date(t + 'T12:00');
  const lifeMonths = lifeEnd ? (lifeEnd.getFullYear() - tD.getFullYear()) * 12 + lifeEnd.getMonth() - tD.getMonth() - (lifeEnd.getDate() < tD.getDate() ? 1 : 0) : 0;
  const lifePct = lifeDay >= 0 && lifeDay + lifeLeft > 0 ? Math.min(100, (lifeDay / (lifeDay + lifeLeft)) * 100) : 0;
  // either countdown can be folded to one line (remembered in this browser)
  const [lifeFold, setLifeFold] = useState<{ passed?: boolean; left?: boolean }>({});
  useEffect(() => { try { setLifeFold(JSON.parse(localStorage.getItem('lifemgr-life-fold') || '{}') || {}); } catch {} }, []);
  const setFold = (k: 'passed' | 'left', v: boolean) => setLifeFold((f) => { const n = { ...f, [k]: v }; try { localStorage.setItem('lifemgr-life-fold', JSON.stringify(n)); } catch {} return n; });

  return (
    <>
    {lifeDay >= 0 ? (
      <>
      {lifeFold.passed ? (
        <button type="button" className="life life-min" onClick={() => setFold('passed', false)} title="Show the details" aria-expanded={false}>
          🌱 Day <b>{lifeDay.toLocaleString('en-IN')}</b> of your life <span className="life-tog" aria-hidden="true">▸</span>
        </button>
      ) : (
      <div className="life">
        <button type="button" className="life-tog life-x" onClick={() => setFold('passed', true)} title="Make this smaller" aria-label="Collapse" aria-expanded>▾</button>
        <div className="lifen">
          <div><i className="lic" aria-hidden="true">🌱</i><span>Today is day</span><b>{lifeDay.toLocaleString('en-IN')}</b><span>of your life</span></div>
        </div>
        <div className="lifen" style={{ paddingTop: 8, borderTop: '1px solid var(--bd)' }}>
          <div><b style={{ fontSize: 19 }}>{lifeMonthsPassed.toLocaleString('en-IN')}</b><span>months passed</span></div>
          <div><b style={{ fontSize: 19 }}>{Math.floor(lifeMonthsPassed / 12).toLocaleString('en-IN')}</b><span>years passed</span></div>
          <div><b style={{ fontSize: 19 }}>{Math.floor(lifeMonthsPassed / 3).toLocaleString('en-IN')}</b><span>quarters passed</span></div>
          <div><b style={{ fontSize: 19 }}>{Math.floor(Math.max(0, lifeDay) / 7).toLocaleString('en-IN')}</b><span>weeks passed</span></div>
        </div>
        {/* from the moment of birth: the date, at the birth time in Profile if there is one */}
        <LifeSince start={new Date(`${dob}T${/^\d{2}:\d{2}/.test(S.me?.btime || '') ? S.me.btime.slice(0, 5) : '00:00'}`).getTime()} />
      </div>
      )}
      {lifeFold.left ? (
        <button type="button" className="life life-min" onClick={() => setFold('left', false)} title="Show the details" aria-expanded={false}>
          ⏳ {lifeLeft > 0 ? <><b>{(lifeLeft / 365.25).toFixed(1)}</b> years left · {lifePct.toFixed(1)}% lived</> : <>Past your expected {lifeYrs} years</>} <span className="life-tog" aria-hidden="true">▸</span>
        </button>
      ) : (
      <div className="life">
        <button type="button" className="life-tog life-x" onClick={() => setFold('left', true)} title="Make this smaller" aria-label="Collapse" aria-expanded>▾</button>
        <div className="gr">⏳ Based on a life expectancy of {lifeYrs} years</div>
        {lifeLeft > 0 ? (
          <>
            <div className="lifen">
              <div><i className="lic" aria-hidden="true">☀️</i><b>{lifeLeft.toLocaleString('en-IN')}</b><span>days left</span></div>
              <div><i className="lic" aria-hidden="true">📆</i><b>{Math.floor(lifeLeft / 7).toLocaleString('en-IN')}</b><span>weeks left</span></div>
              <div><i className="lic" aria-hidden="true">🌙</i><b>{lifeMonths.toLocaleString('en-IN')}</b><span>months left</span></div>
              <div><i className="lic" aria-hidden="true">🗓️</i><b>{Math.floor(lifeMonths / 3).toLocaleString('en-IN')}</b><span>quarters left</span></div>
              <div><i className="lic" aria-hidden="true">🎂</i><b>{(lifeLeft / 365.25).toFixed(1)}</b><span>years left</span></div>
            </div>
            {lifeEnd ? <LifeClock end={lifeEnd.getTime()} /> : null}
            <div className="bar"><i style={{ width: lifePct + '%' }} /></div>
            <small className="mu">{lifePct.toFixed(1)}% of an expected {lifeYrs}-year life lived · <button className="lk" onClick={() => nav('set', 'x')}>Change life expectancy</button></small>
          </>
        ) : (
          <small className="mu">🎉 You’ve passed your expected {lifeYrs} years — every day is a bonus. <button className="lk" onClick={() => nav('set', 'x')}>Change life expectancy</button></small>
        )}
      </div>
      )}
      </>
    ) : (
      <button className="mu" style={{ display: 'block', marginBottom: 14, background: 'none', border: 0, padding: 0, font: 'inherit', cursor: 'pointer', textAlign: 'left' }} onClick={() => nav('profile', 'x')}>🌱 Add your date of birth in Profile to see which day of your life today is</button>
    )}
    <Running compact onOpen={() => nav('timer', 'x')} />
    <OnThisDay photos={photos} />
    {/* 🌟 your vision and mission statement (written in Goals & Projects) */}
    {S.mission?.vision || S.mission?.mission ? (
      <button type="button" className="card stmt show hstmt" onClick={() => nav('goals', 'x')} title="Open Goals & Projects">
        {S.mission.vision ? <div><small>🌟 My vision</small><p>{S.mission.vision}</p></div> : null}
        {S.mission.mission ? <div><small>🧭 My mission</small><p>{S.mission.mission}</p></div> : null}
      </button>
    ) : (
      <button className="mu" style={{ display: 'block', marginBottom: 14, background: 'none', border: 0, padding: 0, font: 'inherit', cursor: 'pointer', textAlign: 'left' }} onClick={() => nav('goals', 'x')}>🌟 Write your vision &amp; mission statement in Goals &amp; Projects</button>
    )}
    <div className="hg">
      <Weather onSettings={() => nav('set', 'x')} />
      <HomeCard go="fin:overview" icon="💰" title="Finance" rows={[
        ['Income this month', money(inc)], ['Expenses this month', money(exp)],
        ['Savings', red(money(inc - exp), inc < exp)],
        ['Budget used', tl ? red(Math.round((used / tl) * 100) + '%', used > tl) : 'Not set'],
        ['Net worth', money(nw)],
      ]} />
      <HomeCard go="health:workout" icon="🏃" title="Physical" rows={[
        [`Workout today (${td})`, plan || 'Rest day'],
        ['Weight / BMI', body.w ? `${body.w.w} kg${body.bmi ? ` · ${body.bmi.toFixed(1)}` : ''}` : '—'],
      ]} />
      <HomeCard go="diet:x" icon="🥗" title="Diet" rows={[
        ['Diet type', S.dtype || 'Not set'],
        ['Calories today', red(`${kcal} / ${goal} kcal`, kcal > goal)],
        ['Meals logged today', list('meal').filter((r: any) => r.date === t).length],
      ]} />
      <HomeCard go="work:wk" icon="💼" title="Work" rows={[
        ['Current job', job ? `${job.role} · ${job.company}` : 'None'],
        ['Freelance', list('frl').filter((x: any) => x.status === 'Ongoing').map((x: any) => x.client).join(', ') || 'None ongoing'],
        ['Business', list('biz').filter((b: any) => b.status === 'Active').map((b: any) => b.name + (b.role ? ` (${b.role})` : '')).join(', ') || 'None'],
      ]} />
      {/* just today's open tasks, by time (a task's start time, else its due time) */}
      <HomeCard go="todo:x" icon="✅" title="Today's todo" rows={(() => {
        const tdy = open.filter((x: any) => x.due === t).sort((a: any, b: any) => String(a.from || a.dueT || '99').localeCompare(String(b.from || b.dueT || '99')));
        return tdy.length ? tdy.map((x: any) => [x.text || 'Untitled task', x.from || x.dueT ? fmtTime(x.from || x.dueT) : ''] as [string, ReactNode]) : [['Nothing due today', ''] as [string, ReactNode]];
      })()} />
      {/* just the habits due today that aren't marked yet (neither ✓ done nor ✗ missed), by start time */}
      <HomeCard go="habits:x" icon="🔁" title="Habits pending today" rows={(() => {
        const left = activeHabits(list('hab')).filter((h: any) => occursOn(h, t) && !hDone(h, t) && (h.log || {})[t] !== 'x')
          .sort((a: any, b: any) => String(a.from || '99').localeCompare(String(b.from || '99')));
        return left.length ? left.map((h: any) => [h.name || 'Untitled habit', h.from ? fmtTime(h.from) : ''] as [string, ReactNode]) : [['All marked for today 🎉', ''] as [string, ReactNode]];
      })()} />
      <HomeCard go="cal:x" icon="📅" title="Calendar" rows={evs.length ? evs.map((e: any) => [fmtDate(e.date) + (e.time ? ' ' + fmtTime(e.time) : ''), e.title] as [string, ReactNode]) : [['Upcoming', 'Nothing scheduled']]} />
      <HomeCard go="rel:contacts" icon="👥" title="Relationships" rows={relDays.length ? relDays : [['Today & tomorrow', 'Nothing special']]} />
      <HomeCard icon="📓" title="Journal" rows={JR_BACK.map(([l, at]) => {
        const d = at(), e = list('jr').find((r: any) => r.date === d);
        return [l, e ? <button className="lk" title={`Open entry for ${fmtDate(d)}`} onClick={() => { openJournalEntry(e.id); nav('jr', 'x'); }}>{jrSnippet(e)}</button> : <span className="mu">—</span>] as [string, ReactNode];
      })} />
      {/* words learned today, and on this day a week, a month, a year and five years ago */}
      <HomeCard go="lists:word" icon="🔤" title="Words" rows={(() => {
        const all = list('word'), st = (v: string) => all.filter((w: any) => (w.status || 'Learning') === v).length;
        const counts: ([string, ReactNode] | [string])[] = [['Total words', all.length], ['⏸️ Not started', st('Not started')], ['🧠 Learning', st('Learning')], ['✅ Learned', st('Mastered')], ['Learned on']];
        return [...counts, ...WORD_BACK.map(([l, at]) => {
          const ws = all.filter((w: any) => w.date === at()).map((w: any) => w.word).filter(Boolean);
          return [l, ws.length ? ws.join(', ') : <span className="mu">—</span>] as [string, ReactNode];
        })];
      })()} />
      <HomeCard go="docs:x" icon="🗂️" title="Documents" rows={(() => {
        const miss = ([['Aadhaar Card', 'adh'], ['PAN Card', 'pan'], ['Voter ID', 'vid'], ['Birth Certificate', 'bcert'], ['Driving Licence', 'dlc'], ['Passport', 'psp'], ['Marksheets', 'msh']] as const)
          .filter(([, k]) => !list(k).length).map(([l]) => [l, red('Missing', true)] as [string, ReactNode]);
        return miss.length ? miss : [['All documents', '✓ Added']];
      })()} />
    </div>
    </>
  );
}

/** Hours, minutes and seconds since `start` (birth), counting up every second while the page is open. */
function LifeSince({ start }: { start: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, []);
  const ms = Math.max(0, now - start);
  return (
    <div className="lifen" style={{ paddingTop: 8, borderTop: '1px solid var(--bd)' }}>
      <div><b style={{ fontSize: 19 }}>{Math.floor(ms / 3.6e6).toLocaleString('en-IN')}</b><span>hours passed</span></div>
      <div><b style={{ fontSize: 19, fontVariantNumeric: 'tabular-nums' }}>{Math.floor(ms / 6e4).toLocaleString('en-IN')}</b><span>minutes passed</span></div>
      <div><b style={{ fontSize: 19, fontVariantNumeric: 'tabular-nums' }}>{Math.floor(ms / 1000).toLocaleString('en-IN')}</b><span>seconds passed</span></div>
    </div>
  );
}

/** Hours and seconds left until `end`, counting down every second (on its own, so the page around it doesn't redraw). */
function LifeClock({ end }: { end: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(i); }, []);
  const ms = Math.max(0, end - now);
  return (
    <div className="lifen" style={{ paddingTop: 8, borderTop: '1px solid var(--bd)' }}>
      <div><i className="lic" aria-hidden="true">⏰</i><b>{Math.floor(ms / 3.6e6).toLocaleString('en-IN')}</b><span>hours left</span></div>
      <div><i className="lic" aria-hidden="true">⏱️</i><b style={{ fontVariantNumeric: 'tabular-nums' }}>{Math.floor(ms / 1000).toLocaleString('en-IN')}</b><span>seconds left</span></div>
    </div>
  );
}

/* ---------- "Today is…" banner ---------- */

function nextFestival(prof?: any): [string, string] | undefined {
  const t = today(), y = +t.slice(0, 4);
  const c: [string, string][] = [];
  Object.keys(MOVING_FESTIVALS).forEach((d) => { const n = festivalOn(d, prof); if (d > t && n) c.push([d, n]); });
  [y, y + 1].forEach((Y) => Object.entries(FIXED_DAYS).forEach(([md, n]) => { const d = `${Y}-${md}`; if (d > t) c.push([d, n]); }));
  c.sort((a, b) => a[0].localeCompare(b[0]));
  return c[0];
}

export function Banner() {
  const { S, list } = useStore();
  const t = today(), md = t.slice(5);
  const items: string[] = [];
  const fest = festivalOn(t, S.prof);
  if (fest) items.push('🎊 ' + fest);
  if (FIXED_DAYS[md]) items.push('🎊 ' + FIXED_DAYS[md]);
  // events, meetings, checkups, birthdays and anniversaries for today
  dayItems(t, list).filter((x) => !x.startsWith('☐')).forEach((x) => items.push(x));
  if (items.length) return <div className="bn">🎉 <b>Today:</b> {items.join('  ·  ')}</div>;
  const n = nextFestival(S.prof);
  if (!n) return null;
  const days = Math.round((new Date(n[0]).getTime() - new Date(t).getTime()) / 864e5);
  return (
    <div className="bn nx">
      📆 Nothing special today · Next: <b>{n[1]}</b> — {new Date(n[0] + 'T12:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })} ({days === 1 ? 'tomorrow' : `in ${days} days`})
    </div>
  );
}
