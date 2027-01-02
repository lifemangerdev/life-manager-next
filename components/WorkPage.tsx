'use client';
import { contactLeadBoardView, leadBoardView } from './LeadBoard';
import { useState } from 'react';
import { bizIds, inBiz, naturesOf, isCustOrg, isLeadOrg, jobLabel, leadIc, leadStatus } from '@/lib/config';
import { useStore } from '@/lib/store';
import { useScope } from '@/lib/scope';
import { AttImg, Crud } from './Crud';
import { hasWorkRole, isBizRel, useContactPage } from './pages/people';
import { Card, FullView, ListOrAnalytics, Pie, Stat, Stats, Tabbed } from './ui';

/*
 * 🏢 A business's or job's own page (Work › Business / Jobs, click one): its 🎯 leads (all, or 🔥 hot · 🌤️ warm · 🧊 cold),
 * 🛒 customers, 🏪 vendors, 👥 team and 🛍️ goods & services. Each is the usual list (organizations from Lists › Organization, people from
 * Contacts) narrowed to this business / job; one added here starts linked to it.
 * `bizKey`: a business's id, or "wk:<id>" for a job.
 */
type Tab = 'leads' | 'cust' | 'ven' | 'team' | 'goods' | 'plan';

/** 📝 A business plan's sections: [key, title, what to write]. */
export const PLAN_SECTIONS: [string, string, string][] = [
  ['summary', '🧾 Executive summary', 'The business in a few lines: what it does, for whom, and where it’s headed.'],
  ['problem', '❗ Problem', 'What problem or need do your customers have?'],
  ['solution', '💡 Solution', 'What you offer, and how it solves that problem.'],
  ['customers', '🎯 Target customers', 'Who buys it: the kind of people or businesses, where they are, how many.'],
  ['usp', '⭐ Unique value', 'Why customers would pick you over the alternatives.'],
  ['competition', '⚔️ Competition', 'Who else serves them, and how you’re different (Lists › Competitors has the details).'],
  ['revenue', '💰 Revenue model & pricing', 'How you make money: what you charge, and how often.'],
  ['marketing', '📣 Marketing & sales', 'How customers will find you and buy: channels, offers, partnerships.'],
  ['operations', '⚙️ Operations', 'How it runs day to day: place, suppliers, equipment, processes.'],
  ['team', '👥 Team', 'Who does what, and who you still need.'],
  ['finance', '📊 Financial plan', 'Start-up costs, monthly costs, sales target, and when it breaks even.'],
  ['milestones', '🏁 Milestones', 'What you’ll achieve, and by when.'],
  ['risks', '⚠️ Risks', 'What could go wrong, and what you’ll do about it.'],
];

const JOB_PLAN_SECTIONS: typeof PLAN_SECTIONS = [
  ['summary', '🧾 Role and priorities', 'What the role is responsible for and what matters most.'],
  ['goals', '🎯 Goals and success measures', 'What you want to achieve and how you’ll measure progress.'],
  ['projects', '📋 Projects and deliverables', 'The work you own and its expected outcomes.'],
  ['skills', '🧠 Skills and development', 'What you want to learn or improve.'],
  ['resources', '🤝 Resources and stakeholders', 'Who and what you need to do the work.'],
  ['milestones', '🏁 Milestones and next steps', 'What you’ll do next and when.'],
];

/** Each section is saved on its business or job, so the same plan can appear in Docs and Work. */
export function BizPlan({ bizKey }: { bizKey: string }) {
  const { list, patch, readOnly } = useStore();
  const job = bizKey.startsWith('wk:');
  const key = job ? 'wk' : 'biz';
  const id = job ? bizKey.slice(3) : bizKey;
  const b = list(key).find((x: any) => String(x.id) === id);
  if (!b) return <p className="mu">The business or job for this plan is unavailable.</p>;
  const sections = job ? JOB_PLAN_SECTIONS : PLAN_SECTIONS;
  const plan: Record<string, string> = b.plan || {};
  const done = sections.filter(([k]) => String(plan[k] || '').trim()).length;
  const save = (k: string, v: string) => { if (!readOnly && (plan[k] || '') !== v.trim()) patch(key, b.id, { plan: { ...plan, [k]: v.trim() }, edited: new Date().toISOString() }); };
  return (
    <div className="bizplan">
      <p className="mu" style={{ margin: '0 0 10px' }}>📝 {done} of {sections.length} sections written{!readOnly ? ' · each is saved when you leave its box.' : ''}</p>
      {sections.map(([k, t, ph]) => (
        <section key={k} className={'card bizplan-sec' + (String(plan[k] || '').trim() ? ' filled' : '')}>
          <h4>{t}</h4>
          <textarea key={`${bizKey}-${k}`} rows={3} defaultValue={plan[k] || ''} placeholder={ph} aria-label={t.replace(/^\S+\s/, '')} readOnly={readOnly} onBlur={(e) => save(k, e.target.value)} />
        </section>
      ))}
    </div>
  );
}
const HEAT: [string, string][] = [['', '🗂️ All'], ['Hot lead', '🔥 Hot'], ['Warm lead', '🌤️ Warm'], ['Cold lead', '🧊 Cold']];

/** 📆 A week view of selling dishes: each day of the week, the dishes sold on that day (from their 📆 Selling days). */
export function DishWeekView({ rows, onOpen }: { rows: any[]; onOpen: (r: any) => void }) {
  const shortDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const fullDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  return (
    <div className="dish-week-view">
      {fullDays.map((day, i) => {
        const sd = shortDays[i];
        const list = (rows || []).filter((r: any) => ([] as any[]).concat(r.sellDays || []).includes(sd));
        return (
          <section key={day} className="dish-week-day" style={{ marginBottom: 12 }}>
            <h4 style={{ margin: '8px 0 4px' }}>{day} :</h4>
            {list.length ? (
              <ul style={{ margin: 0, paddingLeft: 20 }}>
                {list.map((r: any) => (
                  <li key={r.id} style={{ marginBottom: 4 }}>
                    <button type="button" className="fclear" onClick={() => onOpen(r)} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      {r.photo ? <AttImg att={r.photo} alt="" className="logo" /> : null}
                      <span>{r.name || '—'}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p className="mu" style={{ margin: 0 }}>—</p>}
          </section>
        );
      })}
    </div>
  );
}

/** 🛍️ Goods & services this business sells: budget items and dishes marked as "Selling?". */
export function GoodsServicesView({ bizKey }: { bizKey?: string }) {
  const { list } = useStore();
  const [kind, setKind] = useState<'bud' | 'dish'>('bud');
  const mine = useMine(bizKey);
  const budItems = list('bud').filter((r: any) => mine(r) && !!r.selling);
  const dishes = list('dish').filter((r: any) => !r.arch && !!r.selling);
  return (
    <>
      <div className="sub" role="tablist" aria-label="Goods and services kind">
        <button type="button" role="tab" aria-selected={kind === 'bud'} className={kind === 'bud' ? 'on' : ''} onClick={() => setKind('bud')}>🎯 Budget items ({budItems.length})</button>
        <button type="button" role="tab" aria-selected={kind === 'dish'} className={kind === 'dish' ? 'on' : ''} onClick={() => setKind('dish')}>🍲 Dishes ({dishes.length})</button>
      </div>
      {kind === 'bud' ? (
        <Crud key={`bud-selling-${bizKey || 'all'}`} k="bud" anySide editable confirmDelete="budget item"
          filter={(r) => mine(r) && !!r.selling}
          defaults={{ share: 'Work', ...(bizKey ? { biz: [bizKey] } : {}), selling: 'on' }}
          addLabel="Add selling budget item" empty="No selling budget items yet. Mark a budget item as “Selling?” to show it here." />
      ) : (
        <Crud key={`dish-selling-${bizKey || 'all'}`} k="dish" editable confirmDelete="dish"
          filter={(r) => !r.arch && !!r.selling}
          defaults={{ selling: 'on' }}
          addLabel="Add selling dish" empty="No selling dishes yet. Mark a dish as “Selling?” to show it here."
          ownView={{ label: 'Week view', ic: '📆', render: (rows, act) => <DishWeekView rows={rows} onOpen={act.edit} /> }} />
      )}
    </>
  );
}

/** 🎯 Leads of one business / job (`bizKey`), or of all your work: 🏢 Organizations (all, or 🔥 hot · 🌤️ warm · 🧊 cold) and 👤 Contacts, each its own tab. */
export function LeadsView({ bizKey }: { bizKey?: string }) {
  const { list } = useStore();
  const [kind, setKind] = useState<'org' | 'con'>('org');
  const [heat, setHeat] = useState('');
  const conPage = useContactPage();
  const mine = useMine(bizKey);
  const leadOrgs = list('ven').filter((v: any) => mine(v) && isLeadOrg(v)), leadPeople = list('con').filter((c: any) => mine(c) && hasWorkRole(c, 'Lead'));
  const isHeat = (v: any, h: string) => String(leadStatus(v)).endsWith(h);
  // 📊 Analytics: these leads (all of your work's, or this business's / job's), next to their customers
  const custOrgs = list('ven').filter((v: any) => mine(v) && isCustOrg(v)), custPeople = list('con').filter((c: any) => mine(c) && isBizRel(c, 'Customer'));
  return <ListOrAnalytics analytics={<LeadAnalytics orgs={leadOrgs} people={leadPeople} customers={custOrgs.length + custPeople.length} />} list={(
    <>
      <div className="sub" role="tablist" aria-label="Lead kind">
        <button type="button" role="tab" aria-selected={kind === 'org'} className={kind === 'org' ? 'on' : ''} onClick={() => setKind('org')}>🏢 Organizations ({leadOrgs.length})</button>
        <button type="button" role="tab" aria-selected={kind === 'con'} className={kind === 'con' ? 'on' : ''} onClick={() => setKind('con')}>👤 Contacts ({leadPeople.length})</button>
      </div>
      {kind === 'org' ? <>
        <div className="sub" role="tablist" aria-label="Lead heat">
          {HEAT.map(([h, l]) => <button key={h || 'all'} type="button" role="tab" aria-selected={heat === h} className={heat === h ? 'on' : ''} onClick={() => setHeat(h)}>{l} ({h ? leadOrgs.filter((v: any) => isHeat(v, h)).length : leadOrgs.length})</button>)}
        </div>
        {/* 📋 Board: a column per lead status, drag a card to move it */}
        <Crud key={`ven-lead-${bizKey}-${heat}`} k="ven" anySide editable confirmDelete="organization" ownView={[leadBoardView]} filter={(v) => mine(v) && isLeadOrg(v) && (!heat || isHeat(v, heat))}
          defaults={orgNew(bizKey, { lstat: heat ? `Interested lead › ${heat}` : 'Not contacted' })} addLabel="Add organization lead" empty={heat ? `No ${heat.toLowerCase()}s yet.` : 'No organizations as leads yet: ＋ add one that could become a customer.'} />
      </> : (
        <Crud key={`con-lead-${bizKey}`} k="con" anySide editable confirmDelete="contact" {...conPage.props} ownView={[contactLeadBoardView]} filter={(c) => mine(c) && hasWorkRole(c, 'Lead')}
          // a lead's table: who they are as a lead, not their personal side (still in their form and page)
          tableHide={LEAD_CON_HIDE} defaults={conNew(bizKey, 'Lead')} addLabel="Add contact lead" empty="No contacts as leads yet: ＋ add a person who could become a customer." />
      )}
      {conPage.page}
    </>
  )} />;
}

/** 🛒 Customers of one business / job (`bizKey`), or of all your work: 🏢 Organizations and 👤 Contacts, each its own tab (as in 🎯 Leads). */
export function CustomersView({ bizKey }: { bizKey?: string }) {
  const { list } = useStore();
  const [kind, setKind] = useState<'org' | 'con'>('org');
  const conPage = useContactPage();
  // 💼 Work mode: no 💞 Closeness column in the customers table
  const work = useScope() === 'work';
  const mine = useMine(bizKey);
  const custOrgs = list('ven').filter((v: any) => mine(v) && isCustOrg(v)), custPeople = list('con').filter((c: any) => mine(c) && isBizRel(c, 'Customer'));
  return (
    <>
      <div className="sub" role="tablist" aria-label="Customer kind">
        <button type="button" role="tab" aria-selected={kind === 'org'} className={kind === 'org' ? 'on' : ''} onClick={() => setKind('org')}>🏢 Organizations ({custOrgs.length})</button>
        <button type="button" role="tab" aria-selected={kind === 'con'} className={kind === 'con' ? 'on' : ''} onClick={() => setKind('con')}>👤 Contacts ({custPeople.length})</button>
      </div>
      {kind === 'org' ? (
        <Crud key={`ven-cust-${bizKey}`} k="ven" anySide editable confirmDelete="organization" filter={(v) => mine(v) && isCustOrg(v)} defaults={orgNew(bizKey, { lstat: 'Customer' })} addLabel="Add customer organization" empty="No customer organizations yet." />
      ) : (
        <Crud key={`con-cust-${bizKey}`} k="con" anySide editable confirmDelete="contact" {...conPage.props} tableHide={work ? ['close'] : undefined} filter={(c) => mine(c) && isBizRel(c, 'Customer')} defaults={conNew(bizKey, 'Customer')} addLabel="Add customer contact" empty="No contacts as customers yet." />
      )}
      {conPage.page}
    </>
  );
}

/** Rows of this business / job, or (no bizKey) any of your work: a Work / Both organization, a professional contact. */
const useMine = (bizKey?: string) => (r: any) => !r.arch && (bizKey ? inBiz(r, bizKey) : ['Work', 'Both'].includes(r.share) || ['Professional', 'Both'].includes(r.side) || bizIds(r).length > 0);
const orgNew = (bizKey: string | undefined, extra: Record<string, any>) => ({ share: 'Work', ...(bizKey ? { biz: [bizKey] } : {}), ...extra });
const conNew = (bizKey: string | undefined, rel: string) => ({ side: 'Professional', ...(bizKey ? { biz: [bizKey] } : {}), bizRel: [rel] });
// 🎯 not in a lead contacts table: Personal or professional?, Professional relationship, Team status, Nickname, Personal relation, Closeness
export const LEAD_CON_HIDE = ['side', 'bizRel', 'teamStatus', 'nick', 'rel', 'close'];

/** Work › businesses and current jobs, for tabs: [key ("<id>" / "wk:<id>"), "🏢 name"]. */
export function useWorkTabs(): [string, string][] {
  const { list } = useStore();
  const t = new Date().toISOString().slice(0, 10);
  return [
    ...list('biz').filter((b: any) => !['Closed', 'Sold'].includes(b.status) && !b.noTab).map((b: any) => [String(b.id), `🏢 ${b.name || 'Business'}`] as [string, string]),
    ...list('wk').filter((j: any) => !j.end || j.end >= t).map((j: any) => [`wk:${j.id}`, `🏢 ${jobLabel(j).replace(/^💼 /, '')}`] as [string, string]),
  ];
}

export function WorkPage({ bizKey, title, photo, onClose, fullPage }: { bizKey: string; title: string; photo?: React.ReactNode; onClose: () => void; fullPage?: boolean }) {
  const { list } = useStore();
  const [tab, setTab] = useState<Tab>('leads');
  const conPage = useContactPage();
  const mine = (r: any) => inBiz(r, bizKey) && !r.arch;
  const orgs = list('ven').filter(mine), people = list('con').filter(mine);
  const leadOrgs = orgs.filter(isLeadOrg), custOrgs = orgs.filter(isCustOrg), venOrgs = orgs.filter((v: any) => !isLeadOrg(v) && !isCustOrg(v));
  const leadPeople = people.filter((c: any) => hasWorkRole(c, 'Lead')), custPeople = people.filter((c: any) => isBizRel(c, 'Customer')), team = people.filter((c: any) => hasWorkRole(c, 'Team'));
  const goodsCount = list('bud').filter((r: any) => mine(r) && !!r.selling).length + list('dish').filter((r: any) => !r.arch && !!r.selling).length;
  // 📝 a business (not a job) also has its plan
  const isBiz = list('biz').some((x: any) => String(x.id) === String(bizKey));
  const planDone = (() => { const p = list('biz').find((x: any) => String(x.id) === String(bizKey))?.plan || {}; return PLAN_SECTIONS.filter(([k]) => String(p[k] || '').trim()).length; })();
  const tabs: [Tab, string, number][] = [['leads', '🎯 Leads', leadOrgs.length + leadPeople.length], ['cust', '🛒 Customers', custOrgs.length + custPeople.length], ['ven', '🏪 Vendors', venOrgs.length], ['team', '👥 Team', team.length], ['goods', '🛍️ Goods & Services', goodsCount], ...(isBiz ? [['plan', '📝 Business plan', planDone] as [Tab, string, number]] : [])];
  const body = (
    <div className={fullPage ? 'workbiz-page' : undefined}>
      <div className="workbiz-layout">
        <aside className="workbiz-side">
          <div className="workbiz-side-top">
            <button type="button" className="fclear" onClick={onClose}>← Back</button>
            <div className="workbiz-side-title"><span className="withpic">{photo}{title}</span></div>
            <div className="mu">{tabs.map(([, l, n]) => `${l.split(' ')[0]} ${n}`).join(' · ')}</div>
          </div>
          <nav className="workbiz-nav" role="tablist" aria-label="Business page" aria-orientation="vertical">
            {tabs.map(([k, l, n]) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} className={`workbiz-nav-btn${tab === k ? ' on' : ''}`} onClick={() => setTab(k)}>
                <span>{l}</span><b>{k === 'plan' ? `${n}/${PLAN_SECTIONS.length}` : n}</b>
              </button>
            ))}
          </nav>
        </aside>
        <main className="workbiz-main">
          <div className="workbiz-main-head">
            <h3 style={{ margin: 0 }}>{tabs.find(([k]) => k === tab)?.[1]}</h3>
          </div>
          {tab === 'plan' ? <BizPlan bizKey={bizKey} /> : tab === 'leads' ? <LeadsView bizKey={bizKey} /> : tab === 'cust' ? <CustomersView bizKey={bizKey} /> : tab === 'ven' ? (
            <Crud key="ven-ven" k="ven" anySide editable confirmDelete="organization" filter={(v) => mine(v) && !isLeadOrg(v) && !isCustOrg(v)} defaults={orgNew(bizKey, { lstat: 'Not a lead' })} addLabel="Add vendor" empty="No vendors yet for this one." />
          ) : tab === 'goods' ? (
            <GoodsServicesView bizKey={bizKey} />
          ) : (
            <Crud key="con-team" k="con" anySide editable confirmDelete="contact" {...conPage.props} filter={(c) => mine(c) && hasWorkRole(c, 'Team')} defaults={conNew(bizKey, 'Team')} addLabel="Add team member" empty="No team members yet." />
          )}
          {conPage.page}
        </main>
      </div>
    </div>
  );

  if (fullPage) return body;
  return (
    <FullView title={<span className="withpic">{photo}{title}</span>} onClose={onClose}
      meta={<span className="mu">{tabs.map(([, l, n]) => `${l.split(' ')[0]} ${n}`).join(' · ')}</span>}>
      {body}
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

/** 📊 Leads analytics: how many and how warm, how they're moving (new each month, not yet contacted), and how many became customers. */
export function LeadAnalytics({ orgs, people, customers }: { orgs: any[]; people: any[]; customers: number }) {
  const all = [...orgs, ...people];
  if (!all.length) return <p className="mu">No leads here yet: add some and their analytics show up here.</p>;
  const count = (rows: any[], f: (r: any) => string) => { const o: Record<string, number> = {}; rows.forEach((r) => { const k = f(r); if (k) o[k] = (o[k] || 0) + 1; }); return o; };
  const status = (v: any) => { const s = String(leadStatus(v)).split(' › ').pop() || ''; return s ? `${leadIc(s)} ${s}`.trim() : ''; };
  const heat = (h: string) => orgs.filter((v: any) => String(leadStatus(v)).endsWith(h)).length;
  const month = (r: any) => String(r.created || '').slice(0, 7);
  const months = Array.from({ length: 6 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 5 + i); return d.toISOString().slice(0, 7); });
  const byMonth: Record<string, number> = {};
  months.forEach((m) => { byMonth[new Date(m + '-15').toLocaleDateString('en-IN', { month: 'short', year: '2-digit' })] = all.filter((r) => month(r) === m).length; });
  const thisMonth = all.filter((r) => month(r) === months[5]).length;
  const conv = customers + all.length ? Math.round((customers / (customers + all.length)) * 100) : 0;
  const notYet = orgs.filter((v: any) => leadStatus(v) === 'Not contacted').length;
  return (
    <>
      <Stats>
        <Stat l="🎯 Leads" v={all.length} s={`${orgs.length} organization${orgs.length === 1 ? '' : 's'} · ${people.length} contact${people.length === 1 ? '' : 's'}`} />
        <Stat l="🔥 Hot · 🌤️ Warm · 🧊 Cold" v={`${heat('Hot lead')} · ${heat('Warm lead')} · ${heat('Cold lead')}`} />
        <Stat l="📭 Not contacted yet" v={notYet} />
        <Stat l="🆕 New this month" v={thisMonth} />
        <Stat l="🛒 Became customers" v={`${conv}%`} s={`${customers} customer${customers === 1 ? '' : 's'}`} />
      </Stats>
      <div className="pie-grid">
        {orgs.length ? <Card><Pie title="🚦 Organizations by lead status" data={count(orgs, status)} /></Card> : null}
        <Card><Pie title="🆕 New leads by month" data={byMonth} mode="bar" /></Card>
        {orgs.some((v: any) => naturesOf(v.bnature).length) ? <Card><Pie title="🏭 By industry" data={count(orgs.flatMap((v: any) => naturesOf(v.bnature).map((n) => ({ n }))), (x) => x.n)} mode="bar" /></Card> : null}
        {orgs.some((v: any) => v.city) ? <Card><Pie title="🏙️ By city" data={count(orgs, (v) => String(v.city || '').trim())} mode="bar" /></Card> : null}
      </div>
    </>
  );
}
