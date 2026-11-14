'use client';
import { ReactNode, createContext, useContext, useEffect, useRef, useState } from 'react';
import { autoSaver } from '@/lib/autosave';
import { festivalOn, FIXED_DAYS, MOVING_FESTIVALS } from '@/lib/config';
import { budgetSpent } from './finance';
import { Running } from './timer';
import { Weather } from '../Weather';
import { useFullSrc, usePhotos, useStore } from '@/lib/store';
import { GoalsOverview } from './goals';
import { TodaySchedulePanel } from './planner';
import { ld, money, sumOf, today, weekStartOf, fmtDate } from '@/lib/util';
import { dayItems } from './planner';

export const NavCtx = createContext<(tab: string, sub: string) => void>(() => {});

/**
 * Overview card; with `go` the whole card opens that page, without it the card is static (its rows can hold their own buttons).
 * A row with no value (`[label]`) is a divider heading.
 */
/** 📅 The Overview's periods, and the days each covers (up to today). */
type Period = 'today' | 'yesterday' | 'week' | 'month' | 'lastMonth' | 'year' | 'lastYear' | 'y5' | 'y10';
const PERIODS: [Period, string][] = [['today', 'Today'], ['yesterday', 'Yesterday'], ['week', 'This week'], ['month', 'This month'], ['lastMonth', 'Last month'], ['year', 'This year'], ['lastYear', 'Last year'], ['y5', 'Last 5 years'], ['y10', 'Last 10 years']];
function periodRange(p: Period, t: string): [string, string] {
  const d = new Date(t + 'T12:00'), y = d.getFullYear(), mo = d.getMonth();
  const day = (yy: number, mm: number, dd: number) => ld(new Date(yy, mm, dd, 12));
  if (p === 'today') return [t, t];
  if (p === 'yesterday') { const x = day(y, mo, d.getDate() - 1); return [x, x]; }
  if (p === 'week') return [weekStartOf(t), t];
  if (p === 'month') return [day(y, mo, 1), t];
  if (p === 'lastMonth') return [day(y, mo - 1, 1), day(y, mo, 0)];
  if (p === 'year') return [day(y, 0, 1), t];
  if (p === 'lastYear') return [day(y - 1, 0, 1), day(y - 1, 11, 31)];
  // the last 5 / 10 years up to today
  return [day(y - (p === 'y5' ? 5 : 10), mo, d.getDate() + 1), t];
}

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

/** Photos taken on today's date in earlier years ("2 years ago · 24 Oct 2024"). */
function OnThisDay({ photos }: { photos: any[] | null }) {
  const nav = useContext(NavCtx);
  const [open, setOpen] = useState<any>(null);
  const openSrc = useFullSrc(open);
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
              <img src={p.th || p.data || p.url} alt={p.caption || `Photo from ${fmtDay(p.date)}`} loading="lazy" decoding="async" referrerPolicy="no-referrer" />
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
            <img src={openSrc} alt={open.caption || ''} referrerPolicy="no-referrer" />
            <p><b>{ago(open.date)}</b> · {fmtDay(open.date)} · 📁 {open.album}</p>
            {open.caption ? <p>{open.caption}</p> : null}
            <button className="btn" onClick={() => setOpen(null)}>Close</button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function Scratchpad() {
  const { S, setKey } = useStore();
  // ⌨️ typing only changes this box; it's saved after a pause (and on leaving the box or the page), so the whole
  // Overview isn't redrawn and saved on every key
  const saved = String(S.overviewScratchpad || '');
  const [text, setText] = useState(saved);
  const [saving, setSaving] = useState(false);
  const typing = useRef(false);
  const saveRef = useRef(setKey);
  saveRef.current = setKey;
  const saver = useRef(autoSaver<string>((v) => { typing.current = false; saveRef.current('overviewScratchpad', v); }, 700, setSaving)).current;
  useEffect(() => saver.flush, [saver]);
  // a change saved elsewhere (another device or tab) shows here, unless you're in the middle of typing
  useEffect(() => { if (!typing.current) setText(saved); }, [saved]);
  return (
    <section className="card overview-scratchpad" aria-labelledby="overview-scratchpad-title">
      <h3 id="overview-scratchpad-title">📝 Scratchpad</h3>
      <textarea
        aria-label="Scratchpad notes"
        placeholder="Jot down a thought, reminder, or anything on your mind…"
        rows={5}
        value={text}
        onChange={(e) => { typing.current = true; setText(e.target.value); saver.change(e.target.value); }}
        onBlur={saver.flush}
        style={{ width: '100%', minHeight: 130, resize: 'vertical', boxSizing: 'border-box' }}
      />
      <small className="mu">{saving ? 'Saving…' : 'Notes save automatically.'}</small>
    </section>
  );
}

export function Home() {
  const { S, list } = useStore();
  const { photos } = usePhotos();
  const nav = useContext(NavCtx);
  const t = today();
  // 📅 the period the cards cover (remembered in this browser): money, calories, meals, workouts, tasks, habits, events,
  // journal entries, words and time tracked in it; snapshots (net worth, weight, job, documents) stay as they are
  const [per, setPerState] = useState<Period>('month');
  useEffect(() => { try { const v = localStorage.getItem('lifemgr-ov-period') as Period; if (PERIODS.some(([k]) => k === v)) setPerState(v); } catch {} }, []);
  const setPer = (v: Period) => { setPerState(v); try { localStorage.setItem('lifemgr-ov-period', v); } catch {} };
  const [pFrom, pTo] = periodRange(per, t);
  const pLabel = PERIODS.find(([k]) => k === per)![1].toLowerCase();
  const inP = (d: any) => !!d && String(d).slice(0, 10) >= pFrom && String(d).slice(0, 10) <= pTo;
  const inc = sumOf(list('inc'), 'amt', (r) => inP(r.date));
  const exp = sumOf(list('exp'), 'amt', (r) => inP(r.date));
  const nw = sumOf(list('inv'), 'val') + sumOf(list('bank'), 'bal') - sumOf(list('debt'), 'bal');
  const tl = sumOf(list('bud'), 'lim');
  const used = list('bud').reduce((a: number, b: any) => a + budgetSpent(b, list('exp'), list('bud')), 0);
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
  // 🔢 numbers or 📊 a bar graph, for each card (remembered in this browser)
  const [lifeView, setLifeView] = useState<{ passed?: 'bars'; left?: 'bars' }>({});
  useEffect(() => { try { setLifeView(JSON.parse(localStorage.getItem('lifemgr-life-view') || '{}') || {}); } catch {} }, []);
  const setView = (k: 'passed' | 'left', bars: boolean) => setLifeView((f) => { const n = { ...f, [k]: bars ? 'bars' : undefined }; try { localStorage.setItem('lifemgr-life-view', JSON.stringify(n)); } catch {} return n; });
  const viewPick = (k: 'passed' | 'left') => <LifeViewPick bars={lifeView[k] === 'bars'} onPick={(b) => setView(k, b)} />;
  const setFold = (k: 'passed' | 'left', v: boolean) => setLifeFold((f) => { const n = { ...f, [k]: v }; try { localStorage.setItem('lifemgr-life-fold', JSON.stringify(n)); } catch {} return n; });

  return (
    <>
    <Scratchpad />
    {/* 📅 today at a glance: today's schedule on the left; today's goals, tasks and ⚡ Buy ASAP on the right (as in Vision and Goals › All) */}
    <div className="ov-today">
      <TodaySchedulePanel onOpen={() => nav('sched', 'ideal')} />
      <div className="ov-today-r"><GoalsOverview today open={(level) => nav(level === 'todo' ? 'todo' : 'goals', 'x')} /></div>
    </div>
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
        {viewPick('passed')}
        {lifeView.passed === 'bars' ? <LifeDecades age={lifeDay / 365.25} years={lifeYrs} /> : (
        <div className="lifen" style={{ paddingTop: 8, borderTop: '1px solid var(--bd)' }}>
          <div><b style={{ fontSize: 19 }}>{lifeMonthsPassed.toLocaleString('en-IN')}</b><span>months passed</span></div>
          <div><b style={{ fontSize: 19 }}>{Math.floor(lifeMonthsPassed / 12).toLocaleString('en-IN')}</b><span>years passed</span></div>
          <div><b style={{ fontSize: 19 }}>{Math.floor(lifeMonthsPassed / 3).toLocaleString('en-IN')}</b><span>quarters passed</span></div>
          <div><b style={{ fontSize: 19 }}>{Math.floor(Math.max(0, lifeDay) / 7).toLocaleString('en-IN')}</b><span>weeks passed</span></div>
        </div>
        )}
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
            {viewPick('left')}
            {lifeView.left === 'bars' ? <LifeUnitBars rows={[
              ['☀️ Days', Math.max(0, lifeDay), lifeLeft],
              ['📆 Weeks', Math.floor(Math.max(0, lifeDay) / 7), Math.floor(lifeLeft / 7)],
              ['🌙 Months', lifeMonthsPassed, lifeMonths],
              ['🗓️ Quarters', Math.floor(lifeMonthsPassed / 3), Math.floor(lifeMonths / 3)],
              ['🎂 Years', Math.round((Math.max(0, lifeDay) / 365.25) * 10) / 10, Math.round((lifeLeft / 365.25) * 10) / 10],
            ]} /> : (
            <div className="lifen">
              <div><i className="lic" aria-hidden="true">☀️</i><b>{lifeLeft.toLocaleString('en-IN')}</b><span>days left</span></div>
              <div><i className="lic" aria-hidden="true">📆</i><b>{Math.floor(lifeLeft / 7).toLocaleString('en-IN')}</b><span>weeks left</span></div>
              <div><i className="lic" aria-hidden="true">🌙</i><b>{lifeMonths.toLocaleString('en-IN')}</b><span>months left</span></div>
              <div><i className="lic" aria-hidden="true">🗓️</i><b>{Math.floor(lifeMonths / 3).toLocaleString('en-IN')}</b><span>quarters left</span></div>
              <div><i className="lic" aria-hidden="true">🎂</i><b>{(lifeLeft / 365.25).toFixed(1)}</b><span>years left</span></div>
            </div>
            )}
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
    {/* 🌟 your vision and mission statement (written in Goals) */}
    {S.mission?.vision || S.mission?.mission ? (
      <button type="button" className="card stmt show hstmt" onClick={() => nav('goals', 'x')} title="Open Goals">
        {S.mission.vision ? <div><small>🌟 My vision</small><p>{S.mission.vision}</p></div> : null}
        {S.mission.mission ? <div><small>🧭 My mission</small><p>{S.mission.mission}</p></div> : null}
      </button>
    ) : (
      <button className="mu" style={{ display: 'block', marginBottom: 14, background: 'none', border: 0, padding: 0, font: 'inherit', cursor: 'pointer', textAlign: 'left' }} onClick={() => nav('goals', 'x')}>🌟 Write your vision &amp; mission statement in Goals &amp; Projects</button>
    )}
    <div className="ovper" role="radiogroup" aria-label="Show the cards for">
      <span className="mu">📅 Showing</span>
      {PERIODS.map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={per === k} className={per === k ? 'on' : ''} onClick={() => setPer(k)}>{l}</button>)}
      <small className="mu">{pFrom === pTo ? fmtDate(pFrom) : `${fmtDate(pFrom)} – ${fmtDate(pTo)}`}</small>
    </div>
    <div className="hg">
      <Weather onSettings={() => nav('set', 'x')} />
      <HomeCard go="fin:overview" icon="💰" title="Finance" rows={[
        [`Income ${pLabel}`, money(inc)], [`Expenses ${pLabel}`, money(exp)],
        ['Savings', red(money(inc - exp), inc < exp)],
        ['Budget used', tl ? red(Math.round((used / tl) * 100) + '%', used > tl) : 'Not set'],
        ['Net worth', money(nw)],
      ]} />
    </div>
    </>
  );
}

/** Hours, minutes and seconds since `start` (birth), counting up every second while the page is open. */
/** 🔢 Numbers / 📊 Bar graph, for a life card. */
function LifeViewPick({ bars, onPick }: { bars: boolean; onPick: (bars: boolean) => void }) {
  return (
    <div className="life-view" role="group" aria-label="Show as">
      <button type="button" aria-pressed={!bars} onClick={() => onPick(false)}>🔢 Numbers</button>
      <button type="button" aria-pressed={bars} onClick={() => onPick(true)}>📊 Bar graph</button>
    </div>
  );
}

const DECADE_IC = ['👶', '🧒', '🧑', '💼', '🏡', '🌳', '🧓', '👴', '🪑', '🌅', '✨', '🌟', '🌠', '💫', '⭐'];
const n0 = (v: number) => v.toLocaleString('en-IN', { maximumFractionDigits: 1 });

/** 📊 Your life as a bar per decade, up to the life expectancy: filled as far as you've lived it. */
export function LifeDecades({ age, years }: { age: number; years: number }) {
  const n = Math.max(1, Math.ceil(years / 10));
  return (
    <div className="life-bars" aria-label="Your life by decade">
      <div className="gr">📊 Your life by decade</div>
      {Array.from({ length: n }, (_, i) => {
        const from = i * 10, to = Math.min(years, from + 10), span = to - from;
        const lived = Math.max(0, Math.min(span, age - from));
        const pct = span > 0 ? (lived / span) * 100 : 0;
        const state = pct >= 100 ? '✅ lived' : pct > 0 ? `📍 now · ${Math.round(pct)}% lived` : 'ahead';
        return (
          <div key={i} className={'life-bar' + (pct > 0 && pct < 100 ? ' now' : '')}>
            <span className="life-bar-l">{DECADE_IC[i] || '•'} {n0(from)}–{n0(to)} yrs</span>
            <div className="bar"><i style={{ width: pct + '%' }} /></div>
            <small className="mu">{state}</small>
          </div>
        );
      })}
    </div>
  );
}

/** 📊 Lived and left side by side for days, weeks, months, quarters and years: each bar is your whole expected life. */
export function LifeUnitBars({ rows }: { rows: [string, number, number][] }) {
  return (
    <div className="life-bars" aria-label="Lived and left">
      <div className="gr">📊 Lived <span className="life-key lived" aria-hidden="true" /> and left <span className="life-key" aria-hidden="true" /> of your expected life</div>
      {rows.map(([l, passed, left]) => {
        const pct = passed + left > 0 ? (passed / (passed + left)) * 100 : 0;
        return (
          <div key={l} className="life-bar">
            <span className="life-bar-l">{l}</span>
            <div className="bar" title={`${n0(passed)} lived · ${n0(left)} left`}><i style={{ width: pct + '%' }} /></div>
            <small className="mu"><b>{n0(passed)}</b> lived · <b>{n0(left)}</b> left</small>
          </div>
        );
      })}
    </div>
  );
}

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
