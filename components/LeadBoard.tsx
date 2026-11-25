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
/** The column a lead sits in: its Lead status ("Hot lead" alone counts as Interested › Hot), else `none` (an organization
 * marked a lead before statuses: Interested; a contact lead with none set: Not contacted). */
export const leadColumn = (v: any, none = 'Interested lead') => {
  const s = leadStatus(v);
  return LEAD_COLUMNS.find(([k]) => k === s || k.endsWith(` › ${s}`))?.[0] || none;
};
type Kind = 'ven' | 'con';
const NONE: Record<Kind, string> = { ven: 'Interested lead', con: 'Not contacted' };

/**
 * 📋 Board: a column per lead status, a card per lead — an organization (tick, logo, name, business nature · added,
 * contact · locality) or a person (tick, photo, name, designation · organization · added, phone); drag a card to change
 * its status.
 */
function Board({ k, rows, act }: { k: Kind; rows: any[]; act: Parameters<OwnView['render']>[1] }) {
  const { list, patch } = useStore();
  const [over, setOver] = useState('');
  const sectName = (id: any) => list('sect').find((x: any) => String(x.id) === String(id))?.name || '';
  const orgName = (id: any) => list('ven').find((x: any) => String(x.id) === String(id))?.name || '';
  const col = (v: any) => leadColumn(v, NONE[k]);
  const move = (id: string, to: string) => {
    const v = rows.find((r) => String(r.id) === id);
    if (v && col(v) !== to) patch(k, v.id, { lstat: to, edited: new Date().toISOString() });
  };
  const added = (v: any) => (v.created ? fmtDate(String(v.created).slice(0, 10)) : '');
  const lines = (v: any): [string, string] => (k === 'ven'
    ? [[naturesOf(v.bnature).join(', '), added(v)].filter(Boolean).join(' · '), [v.phone, sectName(v.sect)].filter(Boolean).join(' · ')]
    : [[([] as any[]).concat(v.desig || []).join(', '), orgName(v.org) || v.company || '', added(v)].filter(Boolean).join(' · '), String(v.phone || '')]);
  const pic = (v: any) => (k === 'ven' ? v.logo : v.photo);
  return (
    <div className="lead-board" role="list" aria-label="Leads by status">
      {LEAD_COLUMNS.map(([key, label]) => {
        const here = rows.filter((r) => col(r) === key);
        return (
          <section key={key} className={'lead-col' + (over === key ? ' over' : '')} aria-label={`${label} (${here.length})`}
            onDragOver={(e) => { e.preventDefault(); setOver(key); }} onDragLeave={() => setOver((o) => (o === key ? '' : o))}
            onDrop={(e) => { e.preventDefault(); setOver(''); move(e.dataTransfer.getData('text/plain'), key); }}>
            <header><b>{leadIc(key)} {label}</b><span className="lead-n">{here.length}</span></header>
            {here.map((v) => {
              const [sub, more] = lines(v);
              return (
                <article key={v.id} className={'lead-card' + (act.picked(v) ? ' picked' : '')} draggable role="listitem"
                  onDragStart={(e) => { e.dataTransfer.setData('text/plain', String(v.id)); e.dataTransfer.effectAllowed = 'move'; }}>
                  <input type="checkbox" checked={act.picked(v)} onChange={() => act.toggle(v)} aria-label={`Tick ${v.name || 'lead'}`} />
                  <button type="button" className="lead-open" onClick={() => act.edit(v)} title="Open to edit">
                    <span className="lead-name">{pic(v) ? <AttImg att={pic(v)} alt="" className="logo" /> : null}{v.name || 'Untitled'}</span>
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

/** The Leads lists' 📋 Board view: of organizations (`leadBoardView`) or of contacts (`contactLeadBoardView`). */
export const leadBoardView: OwnView = { label: 'Board', ic: '📋', render: (rows, act) => <Board k="ven" rows={rows} act={act} /> };
export const contactLeadBoardView: OwnView = { label: 'Board', ic: '📋', render: (rows, act) => <Board k="con" rows={rows} act={act} /> };
