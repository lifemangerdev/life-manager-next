'use client';
import { useStore } from '@/lib/store';
import { money, sumOf, today } from '@/lib/util';
import { Stat, Stats, Tabbed } from '../ui';
import { Crud, Hint } from '../Crud';
import { inBiz, jobLabel } from '@/lib/config';
import { useState } from 'react';
import { WorkPage } from '../WorkPage';
import { isBizRel } from './people';
import { WorkShareSettings } from '../WorkShare';
import { Scratchpad } from '../Scratchpad';
// 👥 Relationships › Leads / Customers (loaded with the Work pages)
export { RelCustomers, RelLeads } from '../WorkPage';

export function Jobs() {
  const { list, add } = useStore();
  // 🏢 a job opens as its page: leads, customers, vendors, team
  const [open, setOpen] = useState<any>(null);
  // a company typed on a job that isn't in Vendors yet is added there
  const addVendor = (j: any) => {
    const v = String(j.company || '').trim();
    if (!v || list('ven').some((x: any) => String(x.name || '').trim().toLowerCase() === v.toLowerCase())) return;
    add('ven', { id: Date.now() + 1, name: v, logo: null, vcat: 'Business', web: '', phone: '', addr: '', notes: '', created: new Date().toISOString() });
  };
  const r = list('wk');
  let months = 0;
  r.forEach((j: any) => {
    if (!j.start) return;
    const s = new Date(j.start), e = new Date(j.end || today());
    months += Math.max(0, (e.getFullYear() - s.getFullYear()) * 12 + e.getMonth() - s.getMonth());
  });
  if (open) return <WorkPage fullPage bizKey={`wk:${open.id}`} title={jobLabel(open)} onClose={() => setOpen(null)} />;
  return (
    <Tabbed
      label="Job"
      analytics={
        <Stats>
          <Stat l="Positions" v={r.length} />
          <Stat l="Current" v={r.filter((j: any) => !j.end).length} />
          <Stat l="Experience" v={`${Math.floor(months / 12)} yr ${months % 12} mo`} />
        </Stats>
      }
      main={
        <>
          <Hint>Leave the end date empty for your current job.</Hint>
          <Crud k="wk" empty="No jobs added yet." editable confirmDelete="job" onAdded={addVendor} onEdited={(_, j) => addVendor(j)} onOpen={(j) => setOpen(j)} />
        </>
      }
      more={[['Job hunting', <div key="job-hunting"><Scratchpad storageKey="jobHuntingScratchpad" /><Crud k="jh" empty="No job applications added yet." editable confirmDelete="job application" /></div>]]}
    />
  );
}

/** Freelance or professional work: one row per client / project, with what it pays and whether you've been paid. */
export function Freelance() {
  const { list } = useStore();
  const r = list('frl');
  const ongoing = r.filter((x: any) => x.status === 'Ongoing');
  // time logged against freelance work in the Time Tracker (Work = a client)
  const hours = (x: any) => list('tt').filter((t: any) => t.work === `frl:${x.id}`).reduce((a: number, t: any) => a + (+t.mins || 0), 0) / 60;
  return (
    <Tabbed
      label="Profession / Freelance"
      analytics={
        <Stats>
          <Stat l="🤝 Clients / projects" v={r.length} />
          <Stat l="▶️ Ongoing" v={ongoing.length} />
          <Stat l="💰 Earned" v={money(sumOf(r, 'earned'))} />
          <Stat l="⏳ Awaiting payment" v={r.filter((x: any) => x.paid !== 'Paid' && (x.status === 'Completed' || +x.earned)).length} />
          <Stat l="🧑‍💻 Professions" v={new Set(r.map((x: any) => String(x.prof || '').trim()).filter(Boolean)).size} />
        </Stats>
      }
      main={
        <>
          <Hint>Each client or project you work for on your own — what you do, how you charge, and whether you’ve been paid. Log time against a client in the Time Tracker (Work → the client).</Hint>
          <Crud
            k="frl"
            empty="No freelance or professional work added yet."
            editable
            confirmDelete="client"
            defaults={{ status: 'Ongoing', paid: 'Unpaid' }}
            extra={[{ l: 'Time logged', ic: '⏱️', cell: (x) => { const h = hours(x); return h ? `${Math.round(h * 10) / 10} h` : null; } }]}
          />
        </>
      }
    />
  );
}

export function Business() {
  const { list } = useStore();
  // 🏢 a business opens as its page: leads, customers, vendors, team
  const [open, setOpen] = useState<any>(null);
  const r = list('biz');
  // 🛒 the same test as Relationships › Customers
  const customersOf = (b: any) => list('con').filter((c: any) => !c.arch && inBiz(c, b.id) && isBizRel(c, 'Customer'));
  const active = r.filter((b: any) => b.status === 'Active');
  const opened = open ? r.find((b: any) => String(b.id) === String(open.id)) || open : null;
  return (
    <Tabbed
      label="Business"
      analytics={
        <Stats>
          <Stat l="🏢 Businesses" v={r.length} />
          <Stat l="✅ Active" v={active.length} />
          <Stat l="💵 Invested" v={money(sumOf(r, 'invest'))} />
        </Stats>
      }
      main={
        opened ? <WorkPage fullPage bizKey={String(opened.id)} title={`🏢 ${opened.name || 'Business'}`} onClose={() => setOpen(null)} /> : (
          <>
            <Hint>Businesses you own, run or have invested in. Leave “Closed / sold on” empty while it’s running.</Hint>
            <Crud k="biz" empty="No businesses added yet." editable reorderable onOpen={(b) => setOpen(b)} confirmDelete="business" defaults={{ status: 'Active' }}
              // contacts marked "Also a customer?" of this business
              extra={[{ l: 'Customers', ic: '🛒', cell: (b) => { const cs = customersOf(b); return cs.length ? <span title={cs.map((c: any) => c.name).join(', ')}>🛒 {cs.length} · {cs.slice(0, 3).map((c: any) => c.nick || c.name).join(', ')}{cs.length > 3 ? '…' : ''}</span> : null; } }]} />
          </>
        )
      }
      more={[['🔐 Access', <WorkShareSettings key="access" />]]}
    />
  );
}
