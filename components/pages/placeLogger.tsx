'use client';
/* 📒 Places › Place logger: where you went and when, like the Food logger is for what you ate. */
import { useEffect, useState } from 'react';
import { useStore } from '@/lib/store';
import { fmtMins, ld, money, today } from '@/lib/util';
import { placeOf, visitPatch, visitStats } from '@/lib/placeLog';
import { BulkSet } from '../BulkSet';
import { Crud } from '../Crud';
import { Card, ChartModeToggle, Empty, ListOrAnalytics, Pie, Stat, Stats, useChartMode } from '../ui';

const nowHM = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

/** 📒 Each visit: the place is picked from any Places tab, or typed (a new one joins 📍 Places as Visited). */
export function PlaceLogger() {
  const { list, add, patch } = useStore();
  // the place takes the visit: it's Visited, and a 📍 Places row's first / last visit follow the log; a name in no tab yet
  // joins 📍 Places
  const toPlace = (v: any) => {
    const name = String(v.place || '').trim();
    if (!name) return;
    const at = placeOf(list, name);
    if (!at) { add('plc', { id: Date.now() + 30, title: name, status: 'Visited', ...(v.date ? { first: v.date, lastv: v.date } : {}), created: new Date().toISOString() }); return; }
    const p = visitPatch(at.k, at.r, String(v.date || ''));
    if (Object.keys(p).length) patch(at.k, at.r.id, p);
  };
  return <ListOrAnalytics
    list={<Crud k="plog" freeze editInName dayBreak="date" tableOrder={['place', 'date', 'time', '*']} duplicable dupSameName dupReset={{ date: today(), time: nowHM() }} editable confirmDelete="visit"
      addLabel="Log a visit" empty="Log your first visit: where you went, when and why."
      bulk={(rows, clear) => <BulkSet k="plog" rows={rows} onDone={clear} />}
      onAdded={toPlace} onEdited={(_, r) => toPlace(r)} />}
    analytics={<PlaceLogAnalytics />} />;
}

const PERIODS: [string, string, number][] = [['7', 'Last 7 days', 7], ['30', 'Last 30 days', 30], ['90', 'Last 90 days', 90], ['365', 'Last year', 365], ['all', 'All time', 0]];

/** 📊 Place logger analytics, for a period: visits, places, time and money, where you go most, why, and on which days. */
export function PlaceLogAnalytics() {
  const { list } = useStore();
  const [per, setPerState] = useState('30');
  useEffect(() => { try { const v = localStorage.getItem('lifemgr-plog-an'); if (PERIODS.some(([k]) => k === v)) setPerState(v!); } catch {} }, []);
  const setPer = (v: string) => { setPerState(v); try { localStorage.setItem('lifemgr-plog-an', v); } catch {} };
  const [mode, setMode] = useChartMode('plog');
  const t = today(), days = PERIODS.find(([k]) => k === per)![2];
  const from = days ? (() => { const d = new Date(t + 'T12:00'); d.setDate(d.getDate() - days + 1); return ld(d); })() : '';
  const s = visitStats(list('plog'), from, t);
  const sides = Object.keys(s.bySide).length > 1;
  return (
    <>
      <div className="lbar" style={{ justifyContent: 'space-between', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
        <div className="sub" role="radiogroup" aria-label="Period" style={{ margin: 0 }}>
          {PERIODS.map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={per === k} className={per === k ? 'on' : ''} onClick={() => setPer(k)}>{l}</button>)}
        </div>
        <ChartModeToggle mode={mode} setMode={setMode} />
      </div>
      {!s.rows.length ? <Empty>No visits logged in this period.</Empty> : <>
        <Stats>
          <Stat l="Visits" v={s.rows.length} s={`on ${s.days} day${s.days === 1 ? '' : 's'}`} />
          <Stat l="Places" v={s.places} s={s.newPlaces ? `${s.newPlaces} new` : 'none new'} />
          {s.mins ? <Stat l="Time spent" v={fmtMins(s.mins)} s={`${fmtMins(Math.round(s.mins / s.rows.length))} a visit`} /> : null}
          {s.spent ? <Stat l="Money spent" v={money(s.spent)} s={`${money(s.spent / s.rows.length)} a visit`} /> : null}
        </Stats>
        <div className="pie-grid">
          <Card><Pie title="📍 Where you go most (visits)" data={s.byPlace} mode="bar" /></Card>
          <Card><Pie title="🎯 Why you went" data={s.byWhy} mode={mode} /></Card>
          <Card><Pie title="📅 Visits by weekday" data={s.byWeekday} mode="bar" /></Card>
          {sides ? <Card><Pie title="👥 Personal or work" data={s.bySide} mode={mode} /></Card> : null}
        </div>
      </>}
    </>
  );
}
