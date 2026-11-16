'use client';
import { useEffect, useState } from 'react';
import { UPDATES } from '@/lib/updates';
import { fmtDate } from '@/lib/util';

/** 🆕 Settings › Updates: what's new, as a timeline (newest first); ones since your last look are marked New. */
const SEEN = 'lifemgr-updates-seen';
export function Updates() {
  const [seen, setSeen] = useState<string | null>(null);
  const [area, setArea] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    let was = '';
    try { was = localStorage.getItem(SEEN) || ''; localStorage.setItem(SEEN, UPDATES[0]?.date || ''); } catch {}
    setSeen(was);
  }, []);
  const areas = [...new Set(UPDATES.flatMap((u) => u.areas))].sort();
  const w = q.trim().toLowerCase();
  const shown = UPDATES.map((u) => ({ ...u, items: w ? u.items.filter((x) => x.toLowerCase().includes(w)) : u.items }))
    .filter((u) => (!area || u.areas.includes(area)) && (!w || u.items.length || u.title.toLowerCase().includes(w)));
  return (
    <div className="card upd">
      <div className="upd-head">
        <div><b>🆕 What’s new</b> <span className="mu">· {UPDATES.reduce((a, u) => a + u.items.length, 0)} improvements since {fmtDate(UPDATES[UPDATES.length - 1].date)}</span></div>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔎 Search updates" aria-label="Search updates" />
      </div>
      <div className="sub" role="tablist" aria-label="Area">
        {['', ...areas].map((a) => <button key={a || 'all'} type="button" role="tab" aria-selected={area === a} className={area === a ? 'on' : ''} onClick={() => setArea(a)}>{a || 'All'}</button>)}
      </div>
      {!shown.length ? <p className="mu">Nothing matches.</p> : (
        <ol className="upd-tl">
          {shown.map((u) => {
            const fresh = seen !== null && (!seen || u.date > seen) && seen !== '';
            return (
              <li key={u.date + u.title} className={fresh ? 'new' : ''}>
                <span className="upd-dot" aria-hidden="true" />
                <div className="upd-when">{fmtDate(u.date)} · {new Date(u.date + 'T12:00').toLocaleDateString('en-IN', { weekday: 'short' })}{fresh ? <span className="upd-new">New</span> : null}</div>
                <h3>{u.title}</h3>
                <div className="upd-areas">{u.areas.map((a) => <span key={a} className="tag">{a}</span>)}</div>
                <ul>{u.items.map((x) => <li key={x}>{x}</li>)}</ul>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
