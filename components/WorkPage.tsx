'use client';
import { useState } from 'react';
import { inBiz, isCustOrg, isLeadOrg, leadStatus } from '@/lib/config';
import { useStore } from '@/lib/store';
import { Crud } from './Crud';
import { hasWorkRole } from './pages/people';
import { FullView } from './ui';

/*
 * 🏢 A business's or job's own page (Work › Business / Jobs, click one): its 🎯 leads (all, or 🔥 hot · 🌤️ warm · 🧊 cold),
 * 🛒 customers, 🏪 vendors and 👥 team. Each is the usual list (organizations from Lists › Organization, people from
 * Contacts) narrowed to this business / job; one added here starts linked to it.
 * `bizKey`: a business's id, or "wk:<id>" for a job.
 */
type Tab = 'leads' | 'cust' | 'ven' | 'team';
const HEAT: [string, string][] = [['', '🗂️ All'], ['Hot lead', '🔥 Hot'], ['Warm lead', '🌤️ Warm'], ['Cold lead', '🧊 Cold']];

export function WorkPage({ bizKey, title, photo, onClose }: { bizKey: string; title: string; photo?: React.ReactNode; onClose: () => void }) {
  const { list } = useStore();
  const [tab, setTab] = useState<Tab>('leads');
  const [heat, setHeat] = useState('');
  const mine = (r: any) => inBiz(r, bizKey) && !r.arch;
  const orgs = list('ven').filter(mine), people = list('con').filter(mine);
  const leadOrgs = orgs.filter(isLeadOrg), custOrgs = orgs.filter(isCustOrg), venOrgs = orgs.filter((v: any) => !isLeadOrg(v) && !isCustOrg(v));
  const leadPeople = people.filter((c: any) => hasWorkRole(c, 'Lead')), custPeople = people.filter((c: any) => hasWorkRole(c, 'Customer')), team = people.filter((c: any) => hasWorkRole(c, 'Team'));
  const isHeat = (v: any, h: string) => String(leadStatus(v)).endsWith(h);
  const tabs: [Tab, string, number][] = [['leads', '🎯 Leads', leadOrgs.length + leadPeople.length], ['cust', '🛒 Customers', custOrgs.length + custPeople.length], ['ven', '🏪 Vendors', venOrgs.length], ['team', '👥 Team', team.length]];
  // a new organization / person here starts in this business / job, already a lead, customer, vendor or team member
  const orgNew = (extra: Record<string, any>) => ({ share: 'Work', biz: [bizKey], ...extra });
  const conNew = (rel: string) => ({ side: 'Professional', biz: [bizKey], bizRel: [rel] });
  const section = (h: string, n: number) => <h4 style={{ margin: '14px 0 6px' }}>{h} <span className="mu">({n})</span></h4>;
  return (
    <FullView title={<span className="withpic">{photo}{title}</span>} onClose={onClose}
      meta={<span className="mu">{tabs.map(([, l, n]) => `${l.split(' ')[0]} ${n}`).join(' · ')}</span>}>
      <div className="sub" role="tablist" aria-label="Business page">
        {tabs.map(([k, l, n]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l} ({n})</button>)}
      </div>
      {tab === 'leads' ? (
        <>
          <div className="sub" role="tablist" aria-label="Lead heat">
            {HEAT.map(([h, l]) => <button key={h || 'all'} type="button" role="tab" aria-selected={heat === h} className={heat === h ? 'on' : ''} onClick={() => setHeat(h)}>{l} ({h ? leadOrgs.filter((v: any) => isHeat(v, h)).length : leadOrgs.length + leadPeople.length})</button>)}
          </div>
          {section('🏢 Organizations', heat ? leadOrgs.filter((v: any) => isHeat(v, heat)).length : leadOrgs.length)}
          <Crud key={`ven-lead-${heat}`} k="ven" anySide editable confirmDelete="organization" filter={(v) => mine(v) && isLeadOrg(v) && (!heat || isHeat(v, heat))}
            defaults={orgNew({ lstat: heat ? `Interested lead › ${heat}` : 'Not contacted' })} addLabel="Add lead" empty={heat ? `No ${heat.toLowerCase()}s yet.` : 'No leads yet: ＋ add an organization that could become a customer.'} />
          {heat ? null : <>
            {section('👤 People', leadPeople.length)}
            <Crud key="con-lead" k="con" anySide editable confirmDelete="contact" filter={(c) => mine(c) && hasWorkRole(c, 'Lead')} defaults={conNew('Lead')} addLabel="Add lead" empty="No people as leads yet." />
          </>}
        </>
      ) : tab === 'cust' ? (
        <>
          {section('🏢 Organizations', custOrgs.length)}
          <Crud key="ven-cust" k="ven" anySide editable confirmDelete="organization" filter={(v) => mine(v) && isCustOrg(v)} defaults={orgNew({ lstat: 'Customer' })} addLabel="Add customer" empty="No customer organizations yet." />
          {section('👤 People', custPeople.length)}
          <Crud key="con-cust" k="con" anySide editable confirmDelete="contact" filter={(c) => mine(c) && hasWorkRole(c, 'Customer')} defaults={conNew('Customer')} addLabel="Add customer" empty="No people as customers yet." />
        </>
      ) : tab === 'ven' ? (
        <Crud key="ven-ven" k="ven" anySide editable confirmDelete="organization" filter={(v) => mine(v) && !isLeadOrg(v) && !isCustOrg(v)} defaults={orgNew({ lstat: 'Not a lead' })} addLabel="Add vendor" empty="No vendors yet for this one." />
      ) : (
        <Crud key="con-team" k="con" anySide editable confirmDelete="contact" filter={(c) => mine(c) && hasWorkRole(c, 'Team')} defaults={conNew('Team')} addLabel="Add team member" empty="No team members yet." />
      )}
    </FullView>
  );
}
