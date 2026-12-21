'use client';
import { useScope } from '@/lib/scope';
import { Fragment, ReactNode, createContext, useContext, useEffect, useState } from 'react';
import { Scratchpad } from '../Scratchpad';
export { Scratchpad } from '../Scratchpad';
import { festivalOn, FIXED_DAYS, MOVING_FESTIVALS } from '@/lib/config';
import { Running } from './timer';
import { Weather } from '../Weather';
import { useFullSrc, usePhotos, useStore } from '@/lib/store';
import { AttImg } from '../Crud';
import { DefaultCover, MOVED_COVERS } from '../PageCover';
import { GoalsOverview } from './goals';
import { TodayHabitsPanel, TodaySchedulePanel } from './planner';
import { TodaysDiet, TodayWorkoutPanel } from './health';
import { ActiveProblemsPanel, GroomingTodayPanel } from './lists';
import { ld, today, fmtDate } from '@/lib/util';
import { dayItems } from './planner';

import { NavCtx } from '@/lib/navigation';
export { NavCtx } from '@/lib/navigation';

/**
 * Overview card; with `go` the whole card opens that page, without it the card is static (its rows can hold their own buttons).
 * A row with no value (`[label]`) is a divider heading.
 */
export function HomeCard({ go, icon, title, rows, cover, bare, defCover, onOpen }: { go?: string; icon: string; title: string; rows: ([string, ReactNode] | [string])[]; cover?: boolean; bare?: boolean; defCover?: boolean; onOpen?: () => void }) {
  const nav = useContext(NavCtx);
  // 🖼️ with `cover`: the page's own cover photo (set on that page) across the top of the card
  const { S } = useStore();
  const pic = cover && go ? S?.covers?.[go] ?? S?.covers?.[MOVED_COVERS[go]] : null;
  const body = (
    <>
      {pic ? <AttImg att={pic} alt="" className="hc-cover" /> : cover && defCover && go && pic !== false ? <div className="hc-cover hc-cover-def"><DefaultCover page={go} /></div> : null}
      <h3>{icon} {title}</h3>
      {/* ℹ️ info off: just the cover and title */}
      {bare ? null : rows.map((r, i) => (r.length === 1
        ? <div className="hc-div" key={i}>{r[0]}</div>
        : <div className="row" key={i}><span className="mu">{r[0]}</span><b>{r[1]}</b></div>))}
    </>
  );
  // `onOpen`: a card that opens something on its own page (e.g. a tab there), not another page
  if (onOpen) return <button className="hc" onClick={onOpen}>{body}</button>;
  if (!go) return <div className="hc static">{body}</div>;
  const [t, s] = go.split(':');
  return <button className="hc" onClick={() => nav(t, s)}>{body}</button>;
}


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

/** 🏠 Overview's panels that fold, with the title each shows when folded. */
const OV_CELLS_BASE: [string, string][] = [['weather', '🌤️ Weather'], ['goals', '✅ Today’s tasks & goals'], ['sched', '📅 Today’s schedule'], ['habits', '🔁 Habit tracker'], ['diet', '🥗 Today’s diet plan'], ['workout', '🏋️ Today’s workout plan'], ['groom', '👕 Today’s grooming'], ['prob', '🧱 Active problems']];

export function Home() {
  const { S } = useStore();
  const nav = useContext(NavCtx);
  const scope = useScope();
  const workMode = scope === 'work';
  const OV_CELLS = OV_CELLS_BASE
    .filter(([k]) => !(workMode && k === 'weather'))
    .map(([k, label]) => [k, workMode && k === 'habits' ? '🔁 Daily tracker' : label] as [string, string]);
  // ▾ each of today's panels folds to a one-line title (remembered in this browser); ⊟ Collapse all / ⊞ Expand all does them and the life cards at once
  const [ovFold, setOvFold] = useState<Record<string, boolean>>({});
  useEffect(() => { try { setOvFold(JSON.parse(localStorage.getItem('lifemgr-ov-fold') || '{}') || {}); } catch {} }, []);
  const saveOv = (n: Record<string, boolean>) => { try { localStorage.setItem('lifemgr-ov-fold', JSON.stringify(n)); } catch {} return n; };
  const foldOv = (k: string, v: boolean) => setOvFold((f) => saveOv({ ...f, [k]: v }));
  const anyOpen = OV_CELLS.some(([k]) => !ovFold[k]);
  const foldAllOv = (v: boolean) => {
    setOvFold((f) => saveOv({ ...f, ...Object.fromEntries(OV_CELLS.map(([k]) => [k, v])) }));
  };
  const cell = (k: string, order: number, node: ReactNode, cls = '', onBody?: (e: React.MouseEvent) => void) => {
    const label = OV_CELLS.find(([x]) => x === k)?.[1] || OV_CELLS_BASE.find(([x]) => x === k)![1];
    if (workMode && k === 'weather') return null;
    return (
      <div className={'ov-cell' + cls} style={{ order }}>
        {ovFold[k] ? (
          <button type="button" className="life life-min ov-min" onClick={() => foldOv(k, false)} title="Show it" aria-expanded={false}>{label} <span className="life-tog" aria-hidden="true">▸</span></button>
        ) : (
          <div className="ov-wrap" onClick={onBody}>
            <button type="button" className="life-x ov-x" onClick={(e) => { e.stopPropagation(); foldOv(k, true); }} title="Make this smaller" aria-label={`Collapse ${label}`} aria-expanded>▾</button>
            {node}
          </div>
        )}
      </div>
    );
  };

  return (
    <>
    <Scratchpad />
    {/* 📅 today at a glance, two by two: weather | overdue, today's tasks and goals, Buy ASAP; today's schedule | habit tracker;
        today's diet plan | today's workout plan */}
    {/* two columns that don't share row heights, so a short card leaves no gap under it; on a phone one column, in order 1–6 */}
    <div className="lbar ov-foldall" style={{ justifyContent: 'flex-end', margin: '0 0 8px' }}>
      {anyOpen
        ? <button type="button" className="fclear" onClick={() => foldAllOv(true)} title="Fold every panel to its title">⊟ Collapse all</button>
        : <button type="button" className="fclear" onClick={() => foldAllOv(false)} title="Open every panel">⊞ Expand all</button>}
    </div>
    <div className="ov-grid">
      <div className="ov-col">
        {!workMode ? cell('weather', 1, <Weather onSettings={() => nav('set', 'x')} />) : null}
        {!workMode ? cell('sched', 3, <TodaySchedulePanel onOpen={() => nav('sched', 'ideal')} />) : null}
        {!workMode ? cell('diet', 5, <TodaysDiet />, ' ov-diet', (e) => { if (!(e.target as HTMLElement).closest('a, button')) nav('diet', 'x'); }) : null}
        {!workMode ? cell('groom', 7, <GroomingTodayPanel onOpen={() => nav('lists', 'cloth')} />) : null}
      </div>
      <div className="ov-col">
        {cell('goals', 2, <GoalsOverview today open={(level) => nav(level === 'todo' ? 'todo' : 'goals', 'x')} />, ' ov-today-r')}
        {cell('habits', 4, <TodayHabitsPanel onOpen={() => nav('habits', 'x')} />)}
        {!workMode ? cell('workout', 6, <TodayWorkoutPanel onOpen={() => nav('health', 'x')} />) : null}
        {!workMode ? cell('prob', 8, <ActiveProblemsPanel onOpen={() => nav('lists', 'prob')} />) : null}
      </div>
    </div>
    <Running compact onOpen={() => nav('timer', 'x')} />
    {/* 🌟 your vision and mission statement (written in Goals) */}
    {S.mission?.vision || S.mission?.mission ? (
      <button type="button" className="card stmt show hstmt" onClick={() => nav('goals', 'x')} title="Open Goals">
        {S.mission.vision ? <div><small>🌟 My vision</small><p>{S.mission.vision}</p></div> : null}
        {S.mission.mission ? <div><small>🧭 My mission</small><p>{S.mission.mission}</p></div> : null}
      </button>
    ) : (
      <button className="mu" style={{ display: 'block', marginBottom: 14, background: 'none', border: 0, padding: 0, font: 'inherit', cursor: 'pointer', textAlign: 'left' }} onClick={() => nav('goals', 'x')}>🌟 Write your vision &amp; mission statement in Goals &amp; Projects</button>
    )}
    </>
  );
}

export function LifeLeftComing() {
  const { S } = useStore();
  const { photos: everyPhoto } = usePhotos();
  const scope = useScope();
  const photos = everyPhoto === null ? null : everyPhoto.filter((photo: any) => {
    const side = photo?.share === 'Both' ? 'both' : photo?.share === 'Work' || ([] as any[]).concat(photo?.biz ?? []).filter(Boolean).length ? 'work' : 'life';
    return scope === 'all' || side === 'both' || side === scope;
  });
  const nav = useContext(NavCtx);
  const t = today();
  const dob = S.me?.dob;
  const lifeDay = dob ? Math.round((new Date(t).getTime() - new Date(dob).getTime()) / 864e5) : -1;
  const dobDate = dob ? new Date(dob + 'T12:00') : null;
  const todayDate = new Date(t + 'T12:00');
  const lifeMonthsPassed = dobDate
    ? Math.max(0, (todayDate.getFullYear() - dobDate.getFullYear()) * 12 + todayDate.getMonth() - dobDate.getMonth() - (todayDate.getDate() < dobDate.getDate() ? 1 : 0))
    : 0;
  const lifeYrs = +(S.prof?.lifeExp) || 80;
  const lifeEnd = dob ? new Date(dob + 'T12:00') : null;
  if (lifeEnd) { lifeEnd.setFullYear(lifeEnd.getFullYear() + Math.floor(lifeYrs)); lifeEnd.setDate(lifeEnd.getDate() + Math.round((lifeYrs % 1) * 365.25)); }
  const lifeLeft = lifeEnd ? Math.round((lifeEnd.getTime() - new Date(t + 'T12:00').getTime()) / 864e5) : 0;
  const tD = new Date(t + 'T12:00');
  const lifeMonths = lifeEnd ? (lifeEnd.getFullYear() - tD.getFullYear()) * 12 + lifeEnd.getMonth() - tD.getMonth() - (lifeEnd.getDate() < tD.getDate() ? 1 : 0) : 0;
  const lifePct = lifeDay >= 0 && lifeDay + lifeLeft > 0 ? Math.min(100, (lifeDay / (lifeDay + lifeLeft)) * 100) : 0;
  const [lifeFold, setLifeFold] = useState<{ passed?: boolean; left?: boolean }>({});
  useEffect(() => { try { setLifeFold(JSON.parse(localStorage.getItem('lifemgr-life-fold') || '{}') || {}); } catch {} }, []);
  const [lifeView, setLifeView] = useState<{ passed?: 'bars' | 'weeks'; left?: 'bars' }>({});
  useEffect(() => { try { setLifeView(JSON.parse(localStorage.getItem('lifemgr-life-view') || '{}') || {}); } catch {} }, []);
  const setView = (key: 'passed' | 'left', view: 'numbers' | 'bars' | 'weeks') => setLifeView((current) => {
    const next = { ...current, [key]: view === 'numbers' ? undefined : view };
    try { localStorage.setItem('lifemgr-life-view', JSON.stringify(next)); } catch {}
    return next;
  });
  const viewPick = (key: 'passed' | 'left') => <LifeViewPick view={lifeView[key] || 'numbers'} showWeeks={key === 'passed'} onPick={(view) => setView(key, view)} />;
  const setFold = (key: 'passed' | 'left', folded: boolean) => setLifeFold((current) => {
    const next = { ...current, [key]: folded };
    try { localStorage.setItem('lifemgr-life-fold', JSON.stringify(next)); } catch {}
    return next;
  });

  return (
    <section className="ov-day" aria-label="Life left and coming">
      <h2>🌅 Life left &amp; coming</h2>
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
              {lifeView.passed === 'weeks' ? <LifeWeeksGrid years={lifeYrs} weeksLived={Math.floor(Math.max(0, lifeDay) / 7)} />
                : lifeView.passed === 'bars' ? <LifeDecades age={lifeDay / 365.25} years={lifeYrs} /> : (
                <div className="lifen" style={{ paddingTop: 8, borderTop: '1px solid var(--bd)' }}>
                  <div><b style={{ fontSize: 19 }}>{lifeMonthsPassed.toLocaleString('en-IN')}</b><span>months passed</span></div>
                  <div><b style={{ fontSize: 19 }}>{Math.floor(lifeMonthsPassed / 12).toLocaleString('en-IN')}</b><span>years passed</span></div>
                  <div><b style={{ fontSize: 19 }}>{Math.floor(lifeMonthsPassed / 3).toLocaleString('en-IN')}</b><span>quarters passed</span></div>
                  <div><b style={{ fontSize: 19 }}>{Math.floor(Math.max(0, lifeDay) / 7).toLocaleString('en-IN')}</b><span>weeks passed</span></div>
                </div>
              )}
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
      <OnThisDay photos={photos} />
    </section>
  );
}

/** Hours, minutes and seconds since `start` (birth), counting up every second while the page is open. */
/** 🔢 Numbers, 📊 bar graph or 🗓️ week grid for a life card. */
function LifeViewPick({ view, showWeeks, onPick }: {
  view: 'numbers' | 'bars' | 'weeks'; showWeeks: boolean;
  onPick: (view: 'numbers' | 'bars' | 'weeks') => void;
}) {
  return (
    <div className="life-view" role="group" aria-label="Show as">
      <button type="button" aria-pressed={view === 'numbers'} onClick={() => onPick('numbers')}>🔢 Numbers</button>
      <button type="button" aria-pressed={view === 'bars'} onClick={() => onPick('bars')}>📊 Bar graph</button>
      {showWeeks ? <button type="button" aria-pressed={view === 'weeks'} onClick={() => onPick('weeks')}>🗓️ Life in weeks</button> : null}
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

export function LifeWeeksGrid({ years, weeksLived }: { years: number; weeksLived: number }) {
  const totalWeeks = Math.ceil(Math.max(0, years) * 52);
  const completed = Math.min(totalWeeks, Math.max(0, Math.floor(weeksLived)));
  const yearRows = Math.ceil(totalWeeks / 52);
  return (
    <div className="life-weeks-wrap">
      <div className="life-weeks-legend" aria-hidden="true">
        <span><i className="life-week lived" /> Lived</span>
        <span><i className="life-week current" /> This week</span>
        <span><i className="life-week" /> Ahead</span>
      </div>
      <div className="life-weeks" role="img"
        aria-label={`Life in weeks: ${completed.toLocaleString('en-IN')} completed weeks out of ${totalWeeks.toLocaleString('en-IN')}, based on ${years} years.`}>
        <div className="life-weeks-axis" aria-hidden="true">
          {Array.from({ length: yearRows }, (_, year) => (
            <Fragment key={year}>
              <span>{year % 5 === 0 ? year : ''}</span>
              {(year + 1) % 5 === 0 && year + 1 < yearRows ? <i className="life-weeks-gap" /> : null}
            </Fragment>
          ))}
        </div>
        <div className="life-weeks-grid" aria-hidden="true">
          {Array.from({ length: yearRows }, (_, year) => (
            <Fragment key={year}>
              <div className="life-weeks-year">
                {Array.from({ length: Math.min(52, totalWeeks - year * 52) }, (_, column) => {
                  const week = year * 52 + column;
                  const lived = week < completed;
                  const current = week === completed && completed < totalWeeks;
                  return <i key={week} className={'life-week' + (lived ? ' lived' : current ? ' current' : '')}
                    title={`Week ${week + 1}: ${lived ? 'completed' : current ? 'in progress' : 'ahead'}`} />;
                })}
              </div>
              {(year + 1) % 5 === 0 && year + 1 < yearRows ? <div className="life-weeks-gap" /> : null}
            </Fragment>
          ))}
        </div>
      </div>
      <small className="mu">{completed.toLocaleString('en-IN')} weeks completed · {Math.max(0, totalWeeks - completed).toLocaleString('en-IN')} weeks remaining</small>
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
