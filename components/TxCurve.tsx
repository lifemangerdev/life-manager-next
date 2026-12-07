'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { Bucket, buckets, curvePath, Gran, highLow, ticks } from '@/lib/curve';
import { money, today, weekStartDay } from '@/lib/util';

const GRANS: [Gran, string][] = [['week', 'Week'], ['month', 'Month'], ['quarter', 'Quarter'], ['year', 'Year']];
const HEIGHT = 300, PAD = { t: 30, r: 16, b: 30, l: 62 };
const short = (n: number) => new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(n);

/** 📈 Totals over time as a curve, with the high and low named; follows the list's filters. */
export function TxCurve({ rows, what, amount = (r) => +r.amt || 0, format = money, duration = false }: {
  rows: any[]; what: string; amount?: (r: any) => number; format?: (value: number) => string; duration?: boolean;
}) {
  const clipId = useId();
  const countLabel = duration ? 'Entries' : 'Transactions';
  const [gran, setGranState] = useState<Gran>('month');
  useEffect(() => { try { const v = localStorage.getItem('lifemgr-curve'); if (v === 'week' || v === 'quarter' || v === 'year') setGranState(v); } catch {} }, []);
  const setGran = (g: Gran) => { setGranState(g); setHover(null); try { localStorage.setItem('lifemgr-curve', g); } catch {} };
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(720);
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => { if (e.contentRect.width) setWidth(e.contentRect.width); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const [hover, setHover] = useState<number | null>(null);

  // how much moved, or how many transactions (the velocity)
  const [byCount, setByCount] = useState(false);
  const list: Bucket[] = buckets(rows, gran, amount, today(), weekStartDay()).map((b) => (byCount ? { ...b, total: b.count } : b));
  const show = (v: number) => byCount
    ? `${v.toLocaleString('en-IN')} ${v === 1 ? (duration ? 'entry' : 'transaction') : countLabel.toLowerCase()}`
    : format(v);
  const { high, low } = highLow(list);
  const positive = ticks(Math.max(0, ...list.map((b) => b.total)));
  const minimum = Math.min(0, ...list.map((b) => b.total));
  const negative = minimum < 0 ? ticks(-minimum).slice(1).reverse().map((value) => -value) : [];
  const scale = [...negative, ...positive];
  const bottom = scale[0], top = scale[scale.length - 1];
  const innerW = Math.max(40, width - PAD.l - PAD.r), innerH = HEIGHT - PAD.t - PAD.b;
  const xAt = (i: number) => PAD.l + (list.length < 2 ? innerW / 2 : (i / (list.length - 1)) * innerW);
  const yAt = (v: number) => PAD.t + innerH - ((v - bottom) / (top - bottom)) * innerH;
  const base = yAt(0);
  const pts = list.map((b, i): [number, number] => [xAt(i), yAt(b.total)]);
  // the period still under way is drawn dashed: it isn't finished
  const openLast = list.length > 1 && list[list.length - 1].open;
  const solid = openLast ? pts.slice(0, -1) : pts;
  const line = curvePath(pts);
  const area = pts.length > 1 ? `${curvePath(solid)}L${solid[solid.length - 1][0]},${base}L${solid[0][0]},${base}Z` : '';
  // as many date labels as fit
  const every = Math.max(1, Math.ceil(list.length / Math.max(2, Math.floor(innerW / 70))));
  const pick = (x: number) => { let at = 0; pts.forEach((p, i) => { if (Math.abs(p[0] - x) < Math.abs(pts[at][0] - x)) at = i; }); return at; };
  const shown = hover !== null && list[hover] ? hover : null;
  const tip = shown !== null ? list[shown] : null;
  const label = (i: number, text: string) => {
    const x = Math.min(width - PAD.r - 2, Math.max(PAD.l + 2, pts[i][0]));
    const near = pts[i][1] - 12 < PAD.t - 18;
    return <text x={x} y={near ? pts[i][1] + 22 : pts[i][1] - 12} textAnchor={pts[i][0] < PAD.l + 60 ? 'start' : pts[i][0] > width - 80 ? 'end' : 'middle'} className="cv-mark">{text}</text>;
  };
  return (
    <div className="card txcv">
      <div className="cv-h">
        <b>📈 {what}{byCount ? `: ${countLabel.toLowerCase()}` : ''} by {gran}</b>
        <div className="vtog" role="group" aria-label="Measure">
          <button type="button" className={byCount ? '' : 'on'} aria-pressed={!byCount} onClick={() => setByCount(false)}>{duration ? 'Duration' : 'Amount'}</button>
          <button type="button" className={byCount ? 'on' : ''} aria-pressed={byCount} onClick={() => setByCount(true)}>{countLabel}</button>
        </div>
        <div className="vtog" role="group" aria-label="Show by">
          {GRANS.map(([g, l]) => <button key={g} type="button" className={gran === g ? 'on' : ''} aria-pressed={gran === g} onClick={() => setGran(g)}>{l}</button>)}
        </div>
      </div>
      {!list.length ? <p className="mu">Nothing dated to show.</p> : (
        <div ref={box} className="cv-plot" onPointerLeave={() => setHover(null)}>
          <svg width="100%" height={HEIGHT} role="img" aria-label={`${what} by ${gran}${high >= 0 ? `: high ${show(list[high].total)} in ${list[high].label}` : ''}${low >= 0 ? `, low ${show(list[low].total)} in ${list[low].label}` : ''}`}
            tabIndex={0}
            onKeyDown={(e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); const d = e.key === 'ArrowRight' ? 1 : -1; setHover(Math.max(0, Math.min(list.length - 1, (hover ?? (d > 0 ? -1 : list.length)) + d))); } else if (e.key === 'Escape') setHover(null); }}
            onBlur={() => setHover(null)}
            onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setHover(pick(e.clientX - r.left)); }}
            onPointerDown={(e) => { const r = e.currentTarget.getBoundingClientRect(); setHover(pick(e.clientX - r.left)); }}>
            {scale.map((v) => (
              <g key={v}>
                <line x1={PAD.l} x2={width - PAD.r} y1={yAt(v)} y2={yAt(v)} className="cv-grid" />
                <text x={PAD.l - 8} y={yAt(v) + 4} textAnchor="end" className="cv-ax">{short(v)}</text>
              </g>
            ))}
            {list.map((b, i) => (i % every === 0 ? <text key={b.key} x={pts[i][0]} y={HEIGHT - 8} textAnchor={list.length > 1 && i === 0 ? 'start' : 'middle'} className="cv-ax">{b.label}</text> : null))}
            {area ? <path d={area} className="cv-area" /> : null}
            <path d={line} className="cv-line" clipPath={openLast ? `url(#${clipId}-done)` : undefined} />
            {openLast ? (
              <>
                <clipPath id={`${clipId}-done`}><rect x={0} y={0} width={pts[pts.length - 2][0]} height={HEIGHT} /></clipPath>
                <clipPath id={`${clipId}-open`}><rect x={pts[pts.length - 2][0]} y={0} width={width} height={HEIGHT} /></clipPath>
                <path d={line} className="cv-line cv-open" clipPath={`url(#${clipId}-open)`} />
              </>
            ) : null}
            {list.length < 40 ? pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={i === high || i === low ? 5 : 3} className={i === high ? 'cv-dot hi' : i === low ? 'cv-dot lo' : 'cv-dot'} />) : [high, low].filter((i) => i >= 0).map((i) => <circle key={i} cx={pts[i][0]} cy={pts[i][1]} r={5} className={i === high ? 'cv-dot hi' : 'cv-dot lo'} />)}
            {high >= 0 ? label(high, `▲ High ${show(list[high].total)}`) : null}
            {low >= 0 && low !== high ? label(low, `▼ Low ${show(list[low].total)}`) : null}
            {shown !== null ? <><line x1={pts[shown][0]} x2={pts[shown][0]} y1={PAD.t} y2={base} className="cv-cross" /><circle cx={pts[shown][0]} cy={pts[shown][1]} r={6} className="cv-dot on" /></> : null}
          </svg>
          {tip ? (
            <div className="cv-tip" style={{ left: Math.min(width - 170, Math.max(0, pts[shown!][0] - 80)), top: 4 }}>
              <b>{tip.label}{tip.open ? ' (so far)' : ''}</b>
              <span>{show(tip.total)}</span>
              <small className="mu">{byCount ? '' : `${tip.count} ${tip.count === 1 ? 'entry' : 'entries'}`}{tip.top ? `${byCount ? '' : ' · '}largest ${format(tip.top)}` : ''}</small>
            </div>
          ) : null}
        </div>
      )}
      {openLast ? <small className="mu">The dashed part is the {gran} still under way, so it isn’t counted as a low.</small> : null}
    </div>
  );
}
