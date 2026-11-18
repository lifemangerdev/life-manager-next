'use client';
import { useState } from 'react';
import { bizIds, inBiz, isCustOrg, isLeadOrg, jobLabel, leadStatus } from '@/lib/config';
import { useStore } from '@/lib/store';
import { Crud } from './Crud';
import { hasWorkRole } from './pages/people';
import { FullView, Tabbed } from './ui';

/*
 * 🏢 A business's or job's own page (Work › Business / Jobs, click one): its 🎯 leads (all, or 🔥 hot · 🌤️ warm · 🧊 cold),
 * 🛒 customers, 🏪 vendors and 👥 team. Each is the usual list (organizations from Lists › Organization, people from
 * Contacts) narrowed to this business / job; one added here starts linked to it.
 * `bizKey`: a business's id, or "wk:<id>" for a job.
 */
type Tab = 'leads' | 'cust' | 'ven' | 'team';
const HEAT: [string, string][] = [['', '🗂️ All'], ['Hot lead', '🔥 Hot'], ['Warm lead', '🌤️ Warm'], ['Cold lead', '🧊 Cold']];

/** 🎯 Leads of one business / job (`bizKey`), or of all your work: 🏢 Organizations (all, or 🔥 hot · 🌤️ warm · 🧊 cold) and 👤 Contacts, each its own tab. */
export function LeadsView({ bizKey }: { bizKey?: string }) {
  const { list } = useStore();
  const [kind, setKind] = useState<'org' | 'con'>('org');
  const [heat, setHeat] = useState('');
  const mine = useMine(bizKey);
  const leadOrgs = list('ven').filter((v: any) => mine(v) && isLeadOrg(v)), leadPeople = list('con').filter((c: any) => mine(c) && hasWorkRole(c, 'Lead'));
  const isHeat = (v: any, h: string) => String(leadStatus(v)).endsWith(h);
  return (
    <>
      <div className="sub" role="tablist" aria-label="Lead kind">
        <button type="button" role="tab" aria-selected={kind === 'org'} className={kind === 'org' ? 'on' : ''} onClick={() => setKind('org')}>🏢 Organizations ({leadOrgs.length})</button>
        <button type="button" role="tab" aria-selected={kind === 'con'} className={kind === 'con' ? 'on' : ''} onClick={() => setKind('con')}>👤 Contacts ({leadPeople.length})</button>
      </div>
      {kind === 'org' ? <>
        <div className="sub" role="tablist" aria-label="Lead heat">
          {HEAT.map(([h, l]) => <button key={h || 'all'} type="button" role="tab" aria-selected={heat === h} className={heat === h ? 'on' : ''} onClick={() => setHeat(h)}>{l} ({h ? leadOrgs.filter((v: any) => isHeat(v, h)).length : leadOrgs.length})</button>)}
        </div>
        <Crud key={`ven-lead-${bizKey}-${heat}`} k="ven" anySide editable confirmDelete="organization" filter={(v) => mine(v) && isLeadOrg(v) && (!heat || isHeat(v, heat))}
          defaults={orgNew(bizKey, { lstat: heat ? `Interested lead › ${heat}` : 'Not contacted' })} addLabel="Add organization lead" empty={heat ? `No ${heat.toLowerCase()}s yet.` : 'No organizations as leads yet: ＋ add one that could become a customer.'} />
      </> : (
        <Crud key={`con-lead-${bizKey}`} k="con" anySide editable confirmDelete="contact" filter={(c) => mine(c) && hasWorkRole(c, 'Lead')} defaults={conNew(bizKey, 'Lead')} addLabel="Add contact lead" empty="No contacts as leads yet: ＋ add a person who could become a customer." />
      )}
    </>
  );
}

/** 🛒 Customers (organizations and people): of one business / job (`bizKey`), or of all your work. */
export function CustomersView({ bizKey }: { bizKey?: string }) {
  const { list } = useStore();
  const mine = useMine(bizKey);
  const custOrgs = list('ven').filter((v: any) => mine(v) && isCustOrg(v)), custPeople = list('con').filter((c: any) => mine(c) && hasWorkRole(c, 'Customer'));
  return (
    <>
      {section('🏢 Organizations', custOrgs.length)}
      <Crud key={`ven-cust-${bizKey}`} k="ven" anySide editable confirmDelete="organization" filter={(v) => mine(v) && isCustOrg(v)} defaults={orgNew(bizKey, { lstat: 'Customer' })} addLabel="Add customer" empty="No customer organizations yet." />
      {section('👤 People', custPeople.length)}
      <Crud key={`con-cust-${bizKey}`} k="con" anySide editable confirmDelete="contact" filter={(c) => mine(c) && hasWorkRole(c, 'Customer')} defaults={conNew(bizKey, 'Customer')} addLabel="Add customer" empty="No people as customers yet." />
    </>
  );
}

/** Rows of this business / job, or (no bizKey) any of your work: a Work / Both organization, a professional contact. */
const useMine = (bizKey?: string) => (r: any) => !r.arch && (bizKey ? inBiz(r, bizKey) : ['Work', 'Both'].includes(r.share) || ['Professional', 'Both'].includes(r.side) || bizIds(r).length > 0);
const orgNew = (bizKey: string | undefined, extra: Record<string, any>) => ({ share: 'Work', ...(bizKey ? { biz: [bizKey] } : {}), ...extra });
const conNew = (bizKey: string | undefined, rel: string) => ({ side: 'Professional', ...(bizKey ? { biz: [bizKey] } : {}), bizRel: [rel] });
const section = (h: string, n: number) => <h4 style={{ margin: '14px 0 6px' }}>{h} <span className="mu">({n})</span></h4>;

/** Work › businesses and current jobs, for tabs: [key ("<id>" / "wk:<id>"), "🏢 name"]. */
export function useWorkTabs(): [string, string][] {
  const { list } = useStore();
  const t = new Date().toISOString().slice(0, 10);
  return [
    ...list('biz').filter((b: any) => !['Closed', 'Sold'].includes(b.status) && !b.noTab).map((b: any) => [String(b.id), `🏢 ${b.name || 'Business'}`] as [string, string]),
    ...list('wk').filter((j: any) => !j.end || j.end >= t).map((j: any) => [`wk:${j.id}`, `🏢 ${jobLabel(j).replace(/^💼 /, '')}`] as [string, string]),
  ];
}

export function WorkPage({ bizKey, title, photo, onClose }: { bizKey: string; title: string; photo?: React.ReactNode; onClose: () => void }) {
  const { list } = useStore();
  const [tab, setTab] = useState<Tab>('leads');
  const mine = (r: any) => inBiz(r, bizKey) && !r.arch;
  const orgs = list('ven').filter(mine), people = list('con').filter(mine);
  const leadOrgs = orgs.filter(isLeadOrg), custOrgs = orgs.filter(isCustOrg), venOrgs = orgs.filter((v: any) => !isLeadOrg(v) && !isCustOrg(v));
  const leadPeople = people.filter((c: any) => hasWorkRole(c, 'Lead')), custPeople = people.filter((c: any) => hasWorkRole(c, 'Customer')), team = people.filter((c: any) => hasWorkRole(c, 'Team'));
  const tabs: [Tab, string, number][] = [['leads', '🎯 Leads', leadOrgs.length + leadPeople.length], ['cust', '🛒 Customers', custOrgs.length + custPeople.length], ['ven', '🏪 Vendors', venOrgs.length], ['team', '👥 Team', team.length]];
  return (
    <FullView title={<span className="withpic">{photo}{title}</span>} onClose={onClose}
      meta={<span className="mu">{tabs.map(([, l, n]) => `${l.split(' ')[0]} ${n}`).join(' · ')}</span>}>
      <div className="sub" role="tablist" aria-label="Business page">
        {tabs.map(([k, l, n]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l} ({n})</button>)}
      </div>
      {tab === 'leads' ? <LeadsView bizKey={bizKey} /> : tab === 'cust' ? <CustomersView bizKey={bizKey} /> : tab === 'ven' ? (
        <Crud key="ven-ven" k="ven" anySide editable confirmDelete="organization" filter={(v) => mine(v) && !isLeadOrg(v) && !isCustOrg(v)} defaults={orgNew(bizKey, { lstat: 'Not a lead' })} addLabel="Add vendor" empty="No vendors yet for this one." />
      ) : (
        <Crud key="con-team" k="con" anySide editable confirmDelete="contact" filter={(c) => mine(c) && hasWorkRole(c, 'Team')} defaults={conNew(bizKey, 'Team')} addLabel="Add team member" empty="No team members yet." />
      )}
    </FullView>
  );
}

/** 👥 Relationships › 🎯 Leads and 🛒 Customers (Work): all your work's, then a tab for each business / job. */
export function RelLeads() {
  const works = useWorkTabs();
  return <Tabbed label="🗂️ All" main={<LeadsView key="all" />} more={works.map(([k, l]) => [l, <LeadsView key={k} bizKey={k} />] as [string, React.ReactNode])} />;
}
export function RelCustomers() {
  const works = useWorkTabs();
  return <Tabbed label="🗂️ All" main={<CustomersView key="all" />} more={works.map(([k, l]) => [l, <CustomersView key={k} bizKey={k} />] as [string, React.ReactNode])} />;
}
