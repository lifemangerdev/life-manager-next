'use client';
import { useState } from 'react';
import { useStore } from '@/lib/store';
import { fmtDate } from '@/lib/util';
import { leadIc, leadStatus, naturesOf } from '@/lib/config';
import { AttImg, type OwnView } from './Crud';

/** 📋 The Leads board's columns, in the order a lead moves through: each a Lead status value and its heading. */
export const LEAD_COLUMNS: [string, string][] = [
  ['Not contacted', 'Not contacted'], ['Not reachable', 'Not reachable'], ['Interested lead', 'Interested'],
  ['Interested lead › Hot lead', 'Hot lead'], ['Interested lead › Warm lead', 'Warm lead'], ['Interested lead › Cold lead', 'Cold lead'],
  ['Not interested', 'Not interested'],
];
/** The column a lead sits in: its Lead status ("Hot lead" alone counts as Interested › Hot), else Interested. */
export const leadColumn = (v: any) => {
  const s = leadStatus(v);
  return LEAD_COLUMNS.find(([k]) => k === s || k.endsWith(` › ${s}`))?.[0] || 'Interested lead';
};

/** 📋 Board: a column per lead status, a card per lead (tick, name, business nature · added, contact · locality); drag a card to change its status. */
function Board({ rows, act }: { rows: any[]; act: Parameters<OwnView['render']>[1] }) {
  const { list, patch } = useStore();
  const [over, setOver] = useState('');
  const sectName = (id: any) => list('sect').find((x: any) => String(x.id) === String(id))?.name || '';
  const move = (id: string, to: string) => {
    const v = rows.find((r) => String(r.id) === id);
    if (v && leadColumn(v) !== to) patch('ven', v.id, { lstat: to, edited: new Date().toISOString() });
  };
  return (
    <div className="lead-board" role="list" aria-label="Leads by status">
      {LEAD_COLUMNS.map(([k, label]) => {
        const here = rows.filter((r) => leadColumn(r) === k);
        return (
          <section key={k} className={'lead-col' + (over === k ? ' over' : '')} aria-label={`${label} (${here.length})`}
            onDragOver={(e) => { e.preventDefault(); setOver(k); }} onDragLeave={() => setOver((o) => (o === k ? '' : o))}
            onDrop={(e) => { e.preventDefault(); setOver(''); move(e.dataTransfer.getData('text/plain'), k); }}>
            <header><b>{leadIc(k)} {label}</b><span className="lead-n">{here.length}</span></header>
            {here.map((v) => {
              const sub = [naturesOf(v.bnature).join(', '), v.created ? fmtDate(String(v.created).slice(0, 10)) : ''].filter(Boolean).join(' · ');
              const more = [v.phone, sectName(v.sect)].filter(Boolean).join(' · ');
              return (
                <article key={v.id} className={'lead-card' + (act.picked(v) ? ' picked' : '')} draggable role="listitem"
                  onDragStart={(e) => { e.dataTransfer.setData('text/plain', String(v.id)); e.dataTransfer.effectAllowed = 'move'; }}>
                  <input type="checkbox" checked={act.picked(v)} onChange={() => act.toggle(v)} aria-label={`Tick ${v.name || 'lead'}`} />
                  <button type="button" className="lead-open" onClick={() => act.edit(v)} title="Open to edit">
                    <span className="lead-name">{v.logo ? <AttImg att={v.logo} alt="" className="logo" /> : null}{v.name || 'Untitled'}</span>
                    {sub ? <small className="mu">{sub}</small> : null}
                    {more ? <small className="mu">{more}</small> : null}
                  </button>
                </article>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}

/** The Leads list's 📋 Board view. */
export const leadBoardView: OwnView = { label: 'Board', ic: '📋', render: (rows, act) => <Board rows={rows} act={act} /> };
