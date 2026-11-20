'use client';
import { C, Field, sectLabel } from '@/lib/config';
import { compass, COMPASS_IC, type Dist, fmtDist } from '@/lib/distance';
import { useStore } from '@/lib/store';
import { WhereMyDay } from '../WhereMyDay';
import { money } from '@/lib/util';
import { Card, ChartModeToggle, Empty, Pie, Stat, Stats, useChartMode } from '../ui';

/** What the analytics need from Places' distances (usePlaceDistances). */
type Distances = { on: boolean; here: { lat: number; lon: number } | null; has: (r: any) => boolean; get: (r: any) => Dist | null | undefined };

// fields that say where or what it is, not something to count by
const SKIP = new Set(['notes', 'photo', 'addr', 'loc', 'pin', 'web', 'phone', 'start', 'end', 'parent']);
const BANDS: [number, string][] = [[5, '0–5 km'], [10, '5–10 km'], [15, '10–15 km'], [20, '15–20 km'], [30, '20–30 km'], [Infinity, '30 km+']];
export const distBand = (m: number) => BANDS.find(([km]) => m / 1000 < km)![1];

const add = (o: Record<string, number>, k: any, by = 1) => { const key = String(k ?? '').trim(); if (key) o[key] = (o[key] || 0) + by; };
const many = (v: any): any[] => ([] as any[]).concat(v ?? []).filter((x) => x !== '' && x != null);

/**
 * 📊 A Places tab's analytics, from its own fields: how many, how many have an address or photo, how far and which way
 * they are from you, and a chart for each thing you can sort them by (city, sector, type, status, developer, tags…).
 * `rows` are the ones the list shows now, so its filters apply here too. `kinds`: the Everything view's place kinds.
 */
export function PlacesAnalytics(props: { k: string; rows: any[]; dist?: Distances; noun: string; kinds?: [string, string, string][] }) {
  // 📍 where you spent each day (Location history), above your places' own charts
  return <>{props.k === 'all' || props.k === 'plc' ? <WhereMyDay /> : null}<PlacesCharts {...props} /></>;
}
function PlacesCharts({ k, rows, dist, noun, kinds }: { k: string; rows: any[]; dist?: Distances; noun: string; kinds?: [string, string, string][] }) {
  const { list } = useStore();
  const [mode, setMode] = useChartMode(`places-${k}`);
  if (!rows.length) return <Empty>No {noun} to analyse yet{kinds ? '' : ' (or none match the filters)'}.</Empty>;
  const kindOf = (r: any) => (kinds ? r.__k : k);
  const fieldsOf = (kk: string): Field[] => C[kk]?.f || [];
  const name = (r: any) => String(r.title || r.name || 'Untitled');

  // 📏 how far and 🧭 which way, for those with an address (when distances are on)
  const placed = dist ? rows.filter((r) => dist.has(r)) : [];
  const measured = dist?.on ? placed.map((r) => [r, dist.get(r)] as const).filter((x): x is readonly [any, Dist] => !!x[1]) : [];
  const near = [...measured].sort((a, b) => a[1].m - b[1].m);
  const bands: Record<string, number> = {}, dirs: Record<string, number> = {};
  measured.forEach(([, d]) => { add(bands, distBand(d.m)); if (d.to && dist?.here) { const c = compass(dist.here, d.to); add(dirs, `${COMPASS_IC[c]} ${c}`); } });
  const bandData = Object.fromEntries(BANDS.map(([, l]) => [l, bands[l] || 0]).filter(([, n]) => n));

  const withPhoto = rows.filter((r) => r.photo || many(r.pics).length).length;
  const fields = kinds ? [] : fieldsOf(k).filter((f, i) => i > 0 && !SKIP.has(f.n));

  // one chart per field that sorts them: a choice, yes / no, a link to another list, tags
  const refLabel = (f: Field, id: any) => {
    const x = list(f.ref!).find((y: any) => String(y.id) === String(id));
    if (!x) return '';
    return f.ref === 'sect' ? sectLabel(x) : f.rl ? String(f.rl(x)) : String(x.name || x.title || '');
  };
  const charts = fields.flatMap((f) => {
    const data: Record<string, number> = {};
    if (f.t === 'checkbox') rows.forEach((r) => add(data, r[f.n] ? 'Yes' : 'No'));
    else if (f.t === 'ref') rows.forEach((r) => { const ids = many(r[f.n]); if (!ids.length) add(data, 'Not set'); ids.forEach((id) => add(data, refLabel(f, id) || 'Deleted')); });
    else if (['select', 'multi', 'combo', 'tags', 'chips'].includes(f.t || '')) rows.forEach((r) => { const vs = many(r[f.n]); if (!vs.length && f.t !== 'tags' && f.t !== 'chips') add(data, 'Not set'); vs.forEach((v) => add(data, f.t === 'tags' ? `#${v}` : v)); });
    else return [];
    const keys = Object.keys(data).filter((x) => x !== 'Not set');
    // nothing filled in yet, or one value for all: not worth a chart
    if (!keys.length || (keys.length === 1 && !data['Not set'] && f.t !== 'checkbox')) return [];
    const long = Object.keys(data).length > 7 || f.t === 'ref' || f.t === 'tags' || f.t === 'chips';
    return [{ f, data, bar: long }];
  });
  // 🚧 a grouped choice (e.g. project status) also by its group: Pre-development, Selling and construction…
  const grouped = fields.filter((f) => Array.isArray(f.o) && f.o.some((o: any) => typeof o !== 'string')).map((f) => {
    const data: Record<string, number> = {};
    rows.forEach((r) => { const v = String(r[f.n] || ''); if (v) add(data, v.split(' › ')[0]); });
    return { f, data };
  }).filter((x) => Object.keys(x.data).length > 1);
  // numbers: their total and average (e.g. flats, towers, price a night)
  const nums = fields.filter((f) => f.t === 'number').map((f) => {
    const vs = rows.map((r) => +r[f.n]).filter((v) => Number.isFinite(v) && v > 0);
    return { f, vs, sum: vs.reduce((a, v) => a + v, 0) };
  }).filter((x) => x.vs.length);
  const fmtN = (f: Field, v: number) => (f.m ? money(v) : Math.round(v).toLocaleString('en-IN'));
  const byKind: Record<string, number> = {};
  if (kinds) rows.forEach((r) => { const kd = kinds.find(([kk]) => kk === kindOf(r)); add(byKind, kd ? `${kd[1]} ${kd[2]}` : 'Other'); });

  return (
    <>
      <div className="lbar" style={{ justifyContent: 'flex-end', marginBottom: 10 }}><ChartModeToggle mode={mode} setMode={setMode} /></div>
      <Stats>
        <Stat l={`📊 ${noun[0].toUpperCase()}${noun.slice(1)}`} v={rows.length} />
        {dist ? <Stat l="📍 With an address" v={`${placed.length} of ${rows.length}`} s={placed.length < rows.length ? `${rows.length - placed.length} without: no distance or map pin` : 'all on the map'} /> : null}
        <Stat l="🖼️ With a photo" v={`${withPhoto} of ${rows.length}`} />
        {near.length ? <Stat l="📏 Nearest" v={fmtDist(near[0][1])} s={name(near[0][0])} /> : null}
        {near.length > 1 ? <Stat l="🚗 Farthest" v={fmtDist(near[near.length - 1][1])} s={name(near[near.length - 1][0])} /> : null}
        {near.length > 1 ? <Stat l="↔️ Average distance" v={fmtDist({ m: near.reduce((a, [, d]) => a + d.m, 0) / near.length } as Dist)} s={`${near.filter(([, d]) => d.m <= 5000).length} within 5 km`} /> : null}
        {nums.map(({ f, vs, sum }) => <Stat key={f.n} l={`${f.ic} ${f.l}`} v={f.m ? `${fmtN(f, sum / vs.length)} avg` : fmtN(f, sum)} s={f.m ? `${fmtN(f, Math.min(...vs))} – ${fmtN(f, Math.max(...vs))}` : `${fmtN(f, sum / vs.length)} on average, ${vs.length} with it`} />)}
      </Stats>
      {dist && !dist.on && placed.length ? <p className="mu" style={{ fontSize: 13 }}>📍 Turn on distances (above the list) to see how far and which way they are from you.</p> : null}
      <div className="pie-grid">
        {kinds ? <Card><Pie title="🗂️ By kind" data={byKind} mode={mode} /></Card> : null}
        {Object.keys(bandData).length ? <Card><Pie title="📏 By distance from you" data={bandData} mode="bar" /></Card> : null}
        {Object.keys(dirs).length ? <Card><Pie title="🧭 By direction from you" data={dirs} mode={mode} /></Card> : null}
        {grouped.map(({ f, data }) => <Card key={`g-${f.n}`}><Pie title={`${f.ic} ${f.l}: by stage`} data={data} mode={mode} /></Card>)}
        {charts.map(({ f, data, bar }) => <Card key={f.n}><Pie title={`${f.ic} By ${f.l.replace(/^(in|on) /i, '').replace(/\?$/, '').toLowerCase()}`} data={data} mode={bar ? 'bar' : mode} /></Card>)}
      </div>
      {near.length ? (
        <Card title="📏 Nearest to you">
          <ol style={{ margin: 0, paddingLeft: 20 }}>
            {near.slice(0, 10).map(([r, d]) => <li key={`${kindOf(r)}-${r.id}`}>{name(r)} <span className="mu">· {fmtDist(d)}{d.to && dist?.here ? ` · ${COMPASS_IC[compass(dist.here, d.to)]} ${compass(dist.here, d.to)}` : ''}</span></li>)}
          </ol>
        </Card>
      ) : null}
    </>
  );
}
