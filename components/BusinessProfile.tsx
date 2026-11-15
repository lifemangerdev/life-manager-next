'use client';
import { FormEvent, useContext, useState } from 'react';
import { inBiz } from '@/lib/config';
import { useStore } from '@/lib/store';
import { fmtDate, money, today } from '@/lib/util';
import { Card, CopyBtn, Empty, Stat, Stats } from './ui';
import { AttImg } from './Crud';
import { NavCtx } from './pages/home';

/*
 * 💼 Profile in Work mode: each of your businesses' profile instead of your own: who it is (tagline, industry, about,
 * mission, what it offers), how to reach it, its registration details and social pages, saved on the business itself
 * (Work › Business), with a summary of its team, customers, vendors, goals and this month's money.
 */
type F = [string, string, string, 'text' | 'para' | 'url' | 'email' | 'tel'];
const SECTIONS: [string, F[]][] = [
  ['🏷️ About', [
    ['tagline', 'Tagline', 'e.g. Home-style meals, delivered hot', 'text'], ['industry', 'Industry', 'e.g. Food & beverage', 'text'],
    ['about', 'About', 'What the business does, for whom', 'para'], ['offer', 'Products / services', 'e.g. Tiffins, catering, meal plans', 'para'],
    ['mission', 'Mission', 'Why it exists', 'para'], ['vision', 'Vision', 'Where it is going', 'para'], ['staff', 'Team size', 'e.g. 12', 'text'],
  ]],
  ['📞 Contact', [
    ['addr', 'Address', 'Office / shop address', 'para'], ['city', 'City', 'e.g. Gurugram', 'text'], ['phone', 'Phone', 'e.g. 98765 43210', 'tel'],
    ['email', 'Email', 'hello@yourbusiness.com', 'email'], ['web', 'Website', 'https://…', 'url'], ['hours', 'Working hours', 'e.g. Mon–Sat, 10 AM – 8 PM', 'text'],
  ]],
  ['📜 Registration', [
    ['legal', 'Legal name', 'As registered', 'text'], ['regType', 'Business type', 'e.g. Sole proprietorship, LLP, Pvt Ltd', 'text'],
    ['gstin', 'GSTIN', '15 characters', 'text'], ['pan', 'PAN', '10 characters', 'text'], ['cin', 'CIN / registration no.', '', 'text'],
  ]],
  ['🌐 Online', [
    ['ig', 'Instagram', 'https://instagram.com/…', 'url'], ['li', 'LinkedIn', 'https://linkedin.com/company/…', 'url'], ['fb', 'Facebook', 'https://facebook.com/…', 'url'],
    ['x', 'X (Twitter)', 'https://x.com/…', 'url'], ['yt', 'YouTube', 'https://youtube.com/@…', 'url'], ['gmb', 'Google Business profile', 'https://g.page/…', 'url'],
  ]],
];

export function BusinessProfiles() {
  const { list } = useStore();
  const nav = useContext(NavCtx);
  const all = list('biz');
  // open ones first; closed / sold ones still have a profile
  const bizs = [...all].sort((a: any, b: any) => (['Closed', 'Sold'].includes(a.status) ? 1 : 0) - (['Closed', 'Sold'].includes(b.status) ? 1 : 0));
  const [pick, setPick] = useState<string>('');
  if (!bizs.length) return <Empty>No business yet. <button type="button" className="fclear" onClick={() => nav('work', 'biz')}>💼 Add your business in Work › Business</button>, and its profile shows here.</Empty>;
  const cur = bizs.find((b: any) => String(b.id) === pick) || bizs[0];
  return (
    <>
      {bizs.length > 1 ? (
        <div className="sub" role="tablist" aria-label="Which business">
          {bizs.map((b: any) => <button key={b.id} type="button" role="tab" aria-selected={b === cur} className={b === cur ? 'on' : ''} onClick={() => setPick(String(b.id))}>🏢 {b.name || 'Business'}</button>)}
        </div>
      ) : null}
      <BusinessProfile key={cur.id} b={cur} />
    </>
  );
}

function BusinessProfile({ b }: { b: any }) {
  const { list, patch } = useStore();
  const nav = useContext(NavCtx);
  const [note, setNote] = useState('');
  const id = b.id, month = today().slice(0, 7);
  const cons = list('con').filter((c: any) => inBiz(c, id) && !c.arch);
  const rel = (c: any, r: string) => ([] as any[]).concat(c.bizRel || []).includes(r);
  const team = cons.filter((c: any) => rel(c, 'Team') || c.teamStatus);
  const customers = cons.filter((c: any) => rel(c, 'Customer'));
  const vendors = list('ven').filter((v: any) => inBiz(v, id) && !v.arch);
  const goals = list('goal').filter((g: any) => inBiz(g, id) && g.status !== 'Completed');
  const inMonth = (r: any) => String(r.date || '').startsWith(month) && inBiz(r, id);
  const moneyIn = list('inc').filter(inMonth).reduce((a: number, r: any) => a + (+r.amt || 0), 0);
  const moneyOut = list('exp').filter(inMonth).reduce((a: number, r: any) => a + (+r.amt || 0), 0);
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const v = Object.fromEntries([...new FormData(e.currentTarget)].map(([k, x]) => [k, String(x).trim()]));
    patch('biz', id, { ...v, edited: new Date().toISOString() });
    setNote('Business profile saved ✓');
    setTimeout(() => setNote(''), 3000);
  };
  const links = SECTIONS[3][1].filter(([k]) => b[k]);
  return (
    <>
      <div className="card pf-head">
        {b.logo ? <AttImg att={b.logo} alt="" className="pf-avatar" /> : <div className="pf-avatar" aria-hidden="true">🏢</div>}
        <div className="pf-id">
          <h3>{b.name || 'Business'}</h3>
          <div className="mu">{[b.tagline, b.industry].filter(Boolean).join(' · ') || 'Add a tagline and industry below'}</div>
          <div className="pf-contact">
            {b.status ? <span>🔖 {b.status}</span> : null}
            {b.start ? <span>📅 Since {fmtDate(b.start)}</span> : null}
            {b.role ? <span>🙋 {b.role}{b.stake ? ` · ${b.stake}% owned` : ''}</span> : null}
            {b.city ? <span>📍 {b.city}</span> : null}
            {b.phone ? <span>📞 {b.phone} <CopyBtn text={b.phone} label="Copy phone" /></span> : null}
            {b.email ? <span>✉️ {b.email} <CopyBtn text={b.email} label="Copy email" /></span> : null}
            {b.web ? <span>🔗 <a href={b.web} target="_blank" rel="noreferrer">{String(b.web).replace(/^https?:\/\//, '')}</a></span> : null}
            {links.map(([k, l]) => <span key={k}><a href={b[k]} target="_blank" rel="noreferrer">{l}</a></span>)}
          </div>
        </div>
        <button type="button" className="fclear" onClick={() => nav('work', 'biz')} title="Name, logo, your role, ownership, partners, status">✏️ Edit in Work › Business</button>
      </div>
      <Stats>
        <Stat l="👥 Team" v={team.length} />
        <Stat l="🤝 Customers" v={customers.length} />
        <Stat l="🏪 Vendors" v={vendors.length} />
        <Stat l="🏔️ Open goals" v={goals.length} />
        <Stat l="💵 Money in" v={money(moneyIn)} s="this month" />
        <Stat l="💸 Money out" v={money(moneyOut)} s="this month" c={moneyOut > moneyIn ? 'var(--rd)' : undefined} />
      </Stats>
      <form onSubmit={save} className="bizprof">
        {SECTIONS.map(([title, fs]) => (
          <Card key={title} title={title}>
            <div className="bizprof-grid">
              {fs.map(([k, l, ph, t]) => (
                <label key={k} className={t === 'para' ? 'wide' : undefined}>
                  {l}
                  {t === 'para' ? <textarea name={k} rows={3} defaultValue={b[k] || ''} placeholder={ph} /> : <input name={k} type={t === 'text' ? 'text' : t} defaultValue={b[k] || ''} placeholder={ph} />}
                </label>
              ))}
            </div>
          </Card>
        ))}
        {b.partners || b.invest || b.notes ? (
          <Card title="🤝 Ownership">
            <dl className="kv">
              {b.partners ? <div><dt>Partners</dt><dd>{String(b.partners)}</dd></div> : null}
              {b.invest ? <div><dt>Money invested</dt><dd>{money(+b.invest)}</dd></div> : null}
              {b.notes ? <div><dt>Notes</dt><dd style={{ whiteSpace: 'pre-wrap' }}>{String(b.notes)}</dd></div> : null}
            </dl>
          </Card>
        ) : null}
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}><button className="btn">Save business profile</button>{note ? <span role="status" className="mu">{note}</span> : null}</div>
      </form>
    </>
  );
}
