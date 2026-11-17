'use client';
import { useEffect, useState } from 'react';
import { UPDATES, updateItem } from '@/lib/updates';
import { fmtDate } from '@/lib/util';

/** 🆕 Settings › Updates: what's new, as a timeline (newest first); ones since your last look are marked New. */
const SEEN = 'lifemgr-updates-seen';
// 🕒 each update's own date and time, newest first
const fmtAt = (at: string) => (at.length > 10 ? `${fmtDate(at.slice(0, 10))} · ${new Date(at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}` : fmtDate(at));
const RELEASES = UPDATES.map((u) => { const items = u.items.map(updateItem).sort((a, b) => b.at.localeCompare(a.at)); return { ...u, items, last: items[0]?.at || u.date, first: items[items.length - 1]?.at || u.date }; });
export function Updates() {
  const [seen, setSeen] = useState<string | null>(null);
  const [area, setArea] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    let was = '';
    try { was = localStorage.getItem(SEEN) || ''; localStorage.setItem(SEEN, RELEASES[0]?.last || ''); } catch {}
    setSeen(was);
  }, []);
  const areas = [...new Set(UPDATES.flatMap((u) => u.areas))].sort();
  const w = q.trim().toLowerCase();
  const shown = RELEASES.map((u) => ({ ...u, items: w ? u.items.filter((x) => x.text.toLowerCase().includes(w)) : u.items }))
    .filter((u) => (!area || u.areas.includes(area)) && (!w || u.items.length || u.title.toLowerCase().includes(w)));
  return (
    <div className="card wn-page">
      <div className="wn-head">
        <div><b>🆕 What’s new</b> <span className="mu">· {UPDATES.reduce((a, u) => a + u.items.length, 0)} improvements since {fmtDate(UPDATES[UPDATES.length - 1].date)}</span></div>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔎 Search updates" aria-label="Search updates" />
      </div>
      <div className="sub" role="tablist" aria-label="Area">
        {['', ...areas].map((a) => <button key={a || 'all'} type="button" role="tab" aria-selected={area === a} className={area === a ? 'on' : ''} onClick={() => setArea(a)}>{a || 'All'}</button>)}
      </div>
      {!shown.length ? <p className="mu">Nothing matches.</p> : (
        <ol className="wn-tl">
          {shown.map((u) => {
            const fresh = seen !== null && seen !== '' && u.last > seen;
            return (
              <li key={u.date + u.title} className={fresh ? 'new' : ''}>
                <span className="wn-dot" aria-hidden="true" />
                <div className="wn-when">{fmtDate(u.first.slice(0, 10))}{u.last.slice(0, 10) !== u.first.slice(0, 10) ? ` – ${fmtDate(u.last.slice(0, 10))}` : ''}{fresh ? <span className="wn-new">New</span> : null}</div>
                <h3>{u.title}</h3>
                <div className="wn-areas">{u.areas.map((a) => <span key={a} className="tag">{a}</span>)}</div>
                <ul>{u.items.map((x) => <li key={x.at + x.text}>{x.at ? <span className="wn-at">🕒 {fmtAt(x.at)}</span> : null}{x.text}</li>)}</ul>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
