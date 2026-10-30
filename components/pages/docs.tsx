'use client';
import { ComponentType } from 'react';
import { onSide, Side, sideDefaults } from '@/lib/config';
import { Tabbed } from '../ui';
import { useScope } from '@/lib/scope';
import { useStore } from '@/lib/store';
import { syncBackLinks } from '@/lib/backlinks';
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
export function Docs() {
  return <Tabbed label="👤 Personal" before={[['🗂️ All', <DocsSide key="all" side="*" />]]} main={<DocsSide key="life" side="life" />} more={[['💼 Work', <DocsSide key="work" side="work" />]]} />;
}

// only custom documents can be for work; the rest are always your own
const WORK_DOCS = ['cdoc'];

export function DocsSide({ side }: { side: Side }) {
  // 💼 Work, by tab or by the top switch, shows only what can be for work
  const scope = useScope();
  const workOnly = side === 'work' || scope === 'work';
  const groups = DOC_GROUPS.map((g) => ({ ...g, items: g.items.filter((d) => !workOnly || WORK_DOCS.includes(d.k)) })).filter((g) => g.items.length);
  const sided = (k: string) => WORK_DOCS.includes(k);
  const { list, patch } = useStore();
  // 🎯 linked budget items (e.g. the fee for an Aadhaar update) list this document back
  const sync = (k: string, b: any, r: any) => syncBackLinks(list, patch, k, 'buds', 'docs', b, r);
  const jump = (k: string) => document.getElementById(`doc-${side}-${k}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return (
    <>
      <div className="sub">
        {groups.flatMap((grp) => grp.items).map((d) => (
          <button key={d.k} onClick={() => jump(d.k)}>
            {d.i} {d.t}{d.page ? '' : ` (${list(d.k).filter((r: any) => !sided(d.k) || onSide(r, side)).length})`}
          </button>
        ))}
      </div>
      {groups.map((grp) => (
        <div key={grp.g}>
          <h2 className="dgrp">{grp.g}</h2>
          {grp.items.map((d) => (
            <section key={d.k} id={`doc-${side}-${d.k}`} className="dsec">
              <h3>{d.i} {d.t}</h3>
              {d.page ? <d.page /> : <Crud key={`${side}-${d.k}`} k={d.k} filter={sided(d.k) ? (r) => onSide(r, side) : undefined} defaults={sided(d.k) ? sideDefaults(side) : undefined} empty={d.empty} editable confirmDelete={d.t} onAdded={(r) => sync(d.k, null, r)} onEdited={(b, r) => sync(d.k, b, r)} onDeleted={(r) => sync(d.k, r, null)} />}
            </section>
          ))}
        </div>
      ))}
    </>
  );
}
