'use client';
import { ComponentType, useState } from 'react';
import { DOC_LINKS, onSide, Side, sideDefaults } from '@/lib/config';
import { Tabbed } from '../ui';
import { useScope } from '@/lib/scope';
import { useStore } from '@/lib/store';
import { Crud } from '../Crud';
import { PassportPhotos } from './photos';

type DocSection = { k: string; t: string; i: string; empty: string; page?: ComponentType };

// All document types live on one page, grouped and separated by headings
const DOC_GROUPS: { g: string; items: DocSection[] }[] = [
  {
    g: 'Gov Docs',
    items: [
      { k: 'adh', t: 'Aadhaar Card', i: '🪪', empty: 'No Aadhaar card added.' },
      { k: 'pan', t: 'PAN Card', i: '💳', empty: 'No PAN card added.' },
      { k: 'vid', t: 'Voter ID', i: '🗳️', empty: 'No Voter ID added.' },
      { k: 'bcert', t: 'Birth Certificate', i: '📜', empty: 'No birth certificate added.' },
      { k: 'dlc', t: 'Driving Licence', i: '🚗', empty: 'No driving licence added.' },
    ],
  },
  {
    g: 'Other Docs',
    items: [
      { k: 'psp', t: 'Passport', i: '🛂', empty: 'No passport added.' },
      { k: 'ppp', t: 'Passport-size Photos', i: '🖼️', empty: '', page: PassportPhotos },
      { k: 'msh', t: 'Formal Education Marksheets', i: '🎓', empty: 'No formal education marksheets added.' },
    ],
  },
  {
    g: 'Custom Docs',
    items: [{ k: 'cdoc', t: 'My Documents', i: '📄', empty: 'No custom documents yet — add insurance policies, agreements, warranties, certificates…' }],
  },
];

/** Docs in tabs: 🗂️ All, 👤 Personal, 💼 Work. */
/** A document's name, as budget items show it. */
const docTitle = (k: string, r: any) => { const n = DOC_LINKS.find(([c]) => c === k)?.[1]; return String((typeof n === 'function' ? n(r) : n ? r[n] : '') || 'Document'); };
/** The budget item a document's "Add in budget?" creates. */
export const budgetFromDoc = (k: string, r: any, id: number) => {
  const cost = +r.budCost || 0;
  return { id, name: docTitle(k, r), share: r.share || 'Personal', biz: [].concat(r.biz ?? []), rec: 'One-time', qty: '1', kind: 'Service', nw: 'Need', docs: [`${k}:${r.id}`], madeByDoc: true, created: new Date().toISOString(), ...(cost ? { ideal: cost, lim: cost } : {}) };
};

export function Docs() {
  return <Tabbed label="👤 Personal" before={[['🗂️ All', <DocsSide key="all" side="*" />]]} main={<DocsSide key="life" side="life" />} more={[['💼 Work', <DocsSide key="work" side="work" />]]} />;
}

// only custom documents can be for work; the rest are always your own
const WORK_DOCS = ['cdoc'];

export function DocsSide({ side }: { side: Side }) {
  // 💼 Work, by tab or by the top switch, shows only what can be for work
  const scope = useScope();
  const workOnly = side === 'work' || scope === 'work';
  const [query, setQuery] = useState('');
  const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const matches = (d: DocSection, r?: any) => {
    const text = [d.t, r?.title, r?.no, r?.qual, r?.board, r?.year, r?.by, r?.notes, ...(r?.tags || []), r?.docImage?.name, r?.docPdf?.name, r?.att?.name].filter(Boolean).join(' ').toLocaleLowerCase();
    return words.every((word) => text.includes(word));
  };
  const groups = DOC_GROUPS.map((g) => ({ ...g, items: g.items.filter((d) => !workOnly || WORK_DOCS.includes(d.k)) })).filter((g) => g.items.length);
  const sided = (k: string) => WORK_DOCS.includes(k);
  const { list, patch, add, del } = useStore();
  const inSide = (k: string, r: any) => (!sided(k) || onSide(r, side)) && (scope === 'all' || !sided(k) || onSide(r, scope === 'work' ? 'work' : 'life'));
  const shownGroups = groups.map((g) => ({ ...g, items: g.items.filter((d) => matches(d) || (!d.page && list(d.k).some((r: any) => inSide(d.k, r) && matches(d, r)))) })).filter((g) => g.items.length);
  const linkedBud = (k: string, r: any) => list('bud').filter((b: any) => ([] as string[]).concat(b.docs || []).includes(`${k}:${r.id}`));
  // 🎯 "Add in budget?": ticked, a budget item is made (or kept up to date) and linked both ways; unticked, one it made goes, unless expenses use it
  const toBudget = (k: string, r: any) => {
    const key = `${k}:${r.id}`, have = linkedBud(k, r), cost = +r.budCost || 0;
    if (r.inBud) {
      if (have.length) { if (cost) patch('bud', have[0].id, { ideal: cost, lim: cost * (+have[0].qty || 1), edited: new Date().toISOString() }); return; }
      const id = Date.now() + 8;
      add('bud', budgetFromDoc(k, r, id));
      patch(k, r.id, { buds: [`bud:${id}`] });
      return;
    }
    have.forEach((b: any) => {
      if (b.madeByDoc && !list('exp').some((e: any) => String(e.bud) === String(b.id))) del('bud', b.id);
      else patch('bud', b.id, { docs: ([] as string[]).concat(b.docs || []).filter((x) => x !== key) });
    });
    if (have.length) patch(k, r.id, { buds: [] });
  };
  // deleted: its budget item stays, without the link
  const unlink = (k: string, r: any) => linkedBud(k, r).forEach((b: any) => patch('bud', b.id, { docs: ([] as string[]).concat(b.docs || []).filter((x) => x !== `${k}:${r.id}`) }));
  // opens ticked when it's in the budget, with what it costs there
  const prep = (k: string) => (r: any) => { const b = linkedBud(k, r)[0]; return { ...r, inBud: !!b, budCost: b ? b.ideal || b.lim || '' : '' }; };
  const jump = (k: string) => document.getElementById(`doc-${side}-${k}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return (
    <>
      <div className="lbar" role="search" aria-label="Search documents" style={{ gap: 8, marginBottom: 12 }}>
        <label style={{ flex: 1 }}>🔎 Search Docs
          <input type="search" aria-label="Search Docs" placeholder="Search Docs by type, name, number, notes or filename…" value={query} onChange={(e) => setQuery(e.target.value)} style={{ width: '100%' }} />
        </label>
        {query ? <button type="button" className="fclear" onClick={() => setQuery('')}>Clear search</button> : null}
      </div>
      {!shownGroups.length ? <p role="status">No documents match “{query.trim()}”. Try another search or clear it.</p> : null}
      <div className="sub">
        {shownGroups.flatMap((grp) => grp.items).map((d) => (
          <button key={d.k} onClick={() => jump(d.k)}>
            {d.i} {d.t}{d.page ? '' : ` (${list(d.k).filter((r: any) => inSide(d.k, r) && matches(d, r)).length})`}
          </button>
        ))}
      </div>
      {shownGroups.map((grp) => (
        <div key={grp.g}>
          <h2 className="dgrp">{grp.g}</h2>
          {grp.items.map((d) => (
            <section key={d.k} id={`doc-${side}-${d.k}`} className="dsec">
              <h3>{d.i} {d.t}</h3>
              {d.page ? <d.page /> : <Crud key={`${side}-${d.k}`} k={d.k} filter={(r) => inSide(d.k, r) && matches(d, r)} defaults={sided(d.k) ? sideDefaults(side) : undefined} empty={d.empty} editable confirmDelete={d.t} prepEdit={prep(d.k)} onAdded={(r) => toBudget(d.k, r)} onEdited={(_, r) => toBudget(d.k, r)} onDeleted={(r) => unlink(d.k, r)} extra={[{ l: 'Budget', ic: '🎯', cell: (r) => (linkedBud(d.k, r).length ? <span className="tag">🎯 In budget</span> : null) }]} />}
            </section>
          ))}
        </div>
      ))}
    </>
  );
}
