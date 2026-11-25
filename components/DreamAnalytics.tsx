'use client';
import { useState } from 'react';
import { useStore } from '@/lib/store';
import { fmtDate, ld, today } from '@/lib/util';
import { countBy, dreamDays, dreamsByMonth, dreamsByWeekday, dreamStreaks, dreamThemes, nightsWithDream } from '@/lib/dreams';
import { nights, sleeps } from '@/lib/sleep';
import { Card, ChartModeToggle, Empty, Pie, Stat, Stats, useChartMode } from './ui';
import { DreamPatterns } from './DreamPatterns';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const hrs = (m: number) => `${Math.floor(m / 60)}h ${String(Math.round(m % 60)).padStart(2, '0')}m`;

/**
 * 📊 Lists › Sleep dream log › Analytics: how often you remember a dream (and streaks), dreams by month and weekday,
 * tags, 🔁 recurring themes (click one for its dreams), 🧠 patterns found by AI and, with sleep in the Time Tracker, how long you slept on
 * mornings with a dream and without.
 */
export function DreamAnalytics() {
  const { list } = useStore();
  const dreams = list('dream');
  const t = today();
  const [mode, setMode] = useChartMode('dreams');
  const [theme, setTheme] = useState<string | null>(null);
  if (!dreams.length) return <Empty>No dreams logged yet: ＋ add last night’s, and its analytics show here.</Empty>;
  const { current, longest } = dreamStreaks(dreams, t);
  const n30 = nightsWithDream(dreams, t, 30);
  const month = t.slice(0, 7);
  const thisMonth = dreams.filter((d: any) => String(d.date || '').startsWith(month)).length;
  const days = dreamDays(dreams);
  const months = dreamsByMonth(dreams, t, 12);
  const top = Math.max(...months.map(([, n]) => n), 1);
  const themes = dreamThemes(dreams);
  const tags = countBy(dreams, 'tags'), kinds = countBy(dreams, 'kind'), wake = countBy(dreams, 'wake');
  const inTheme = theme ? dreams.filter((d: any) => `${d.title || ''} ${d.desc || ''}`.toLowerCase().includes(theme)).sort((a: any, b: any) => String(b.date || '').localeCompare(String(a.date || ''))) : [];
  // 😴 sleep from the Time Tracker, the last 90 mornings: with a dream logged and without
  const from90 = (() => { const x = new Date(t + 'T12:00'); x.setDate(x.getDate() - 89); return ld(x); })();
  const ns = nights(sleeps(list('tt'))).filter((x) => x.wake >= from90 && x.wake <= t);
  const dreamSet = new Set(days);
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const withD = ns.filter((x) => dreamSet.has(x.wake)), without = ns.filter((x) => !dreamSet.has(x.wake));
  return (
    <>
      <Stats>
        <Stat l="🌙 Dreams logged" v={dreams.length} s={`on ${days.length} morning${days.length === 1 ? '' : 's'}`} />
        <Stat l="📅 This month" v={thisMonth} />
        <Stat l="🗓️ Last 30 mornings" v={`${n30} of 30`} s={`${Math.round((n30 / 30) * 100)}% with a dream remembered`} />
        <Stat l="🔥 Streak" v={`${current} day${current === 1 ? '' : 's'}`} s={`Longest: ${longest} day${longest === 1 ? '' : 's'}`} />
        <Stat l="🕰️ Last dream" v={days[0] ? fmtDate(days[0]) : '—'} />
      </Stats>
      <Card title="📈 Dreams by month (last 12 months)">
        <div className="cols" style={{ height: 150 }} role="img" aria-label={'Dreams by month: ' + months.map(([m, n]) => `${MON[+m.slice(5) - 1]} ${n}`).join(', ')}>
          {months.map(([m, n]) => {
            const tip = `${MON[+m.slice(5) - 1]} ${m.slice(0, 4)}: ${n} dream${n === 1 ? '' : 's'}`;
            return (
              <div className={'col' + (m === month ? ' cur' : '')} key={m} title={tip} tabIndex={0} aria-label={tip}>
                <span className="cv">{n || ''}</span>
                <span className="cbar"><i style={{ height: `${(n / top) * 100}%`, opacity: n ? undefined : 0 }} /></span>
                <span className="cl">{MON[+m.slice(5) - 1]}</span>
              </div>
            );
          })}
        </div>
      </Card>
      <div className="an-bar">
        <span className="mu" style={{ fontSize: 13 }}>Show charts as</span>
        <ChartModeToggle mode={mode} setMode={setMode} />
      </div>
      <div className="pie-grid">
        <Pie mode={mode} title="📆 By weekday (the morning you woke)" data={dreamsByWeekday(dreams)} />
        {Object.keys(tags).length ? <Pie mode={mode} title="🔖 By tag" data={tags} /> : null}
        {Object.keys(kinds).length ? <Pie mode={mode} title="🌙 By kind" data={kinds} /> : null}
        {Object.keys(wake).length ? <Pie mode={mode} title="🌅 Woke up feeling" data={wake} /> : null}
      </div>
      <Card title="🔁 Recurring themes">
        {themes.length ? (
          <>
            <p className="mu" style={{ margin: '0 0 8px', fontSize: 13 }}>Words that come up in more than one dream. Click one to see those dreams.</p>
            <div className="dream-themes">
              {themes.map(([w, n]) => <button key={w} type="button" className={'tag' + (theme === w ? ' on' : '')} aria-pressed={theme === w} onClick={() => setTheme(theme === w ? null : w)}>{w} <b>{n}</b></button>)}
            </div>
            {theme ? (
              <ul className="dream-theme-list">
                {inTheme.map((d: any) => <li key={d.id}><span className="mu">{d.date ? fmtDate(d.date) : '—'}</span> · {d.title}</li>)}
              </ul>
            ) : null}
          </>
        ) : <p className="mu" style={{ margin: 0 }}>No word comes up in more than one dream yet.</p>}
      </Card>
      {/* 🧠 Claude reads the dreams and finds their patterns */}
      <DreamPatterns count={dreams.length} />
      {withD.length && without.length ? (
        <Card title="😴 Sleep and dreams (last 90 days, from the Time Tracker)">
          <Stats>
            <Stat l="🌙 Mornings with a dream" v={hrs(avg(withD.map((x) => x.mins)))} s={`average sleep · ${withD.length} night${withD.length === 1 ? '' : 's'}`} />
            <Stat l="🌑 Mornings without" v={hrs(avg(without.map((x) => x.mins)))} s={`average sleep · ${without.length} night${without.length === 1 ? '' : 's'}`} />
          </Stats>
        </Card>
      ) : null}
    </>
  );
}
