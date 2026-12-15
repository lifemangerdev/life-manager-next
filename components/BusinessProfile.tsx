'use client';
import { FormEvent, useContext, useState } from 'react';
import { C, inBiz, naturesOf } from '@/lib/config';
import { regionOfPlace } from '@/lib/geo';
import { savedStatement, statementOf } from '@/lib/statements';
import { useStore } from '@/lib/store';
import { fmtDate, money, today } from '@/lib/util';
import { Card, CopyBtn, Empty, Stat, Stats } from './ui';
import { AddressInput, AttImg } from './Crud';
import { NavCtx } from './pages/home';
import { hasWorkRole, isBizRel } from './pages/people';

/*
 * 💼 Profile in Work mode: each of your businesses' profile instead of your own: who it is (tagline, industry, about,
 * mission, what it offers), how to reach it, its registration details and social pages, saved on the business itself
 * (Work › Business), with a summary of its team, customers, vendors, goals and this month's money.
 */
type F = [string, string, string, 'text' | 'para' | 'url' | 'email' | 'tel' | 'maps' | 'nature'];
const SECTIONS: [string, F[]][] = [
  ['🏷️ About', [
    ['tagline', 'Tagline', 'e.g. Home-style meals, delivered hot', 'text'], ['bnature', 'Business nature', 'Pick or type one, e.g. Service provider', 'nature'],
    ['brief', 'Business brief', 'A short description of the business', 'para'], ['about', 'About', 'What the business does, for whom', 'para'], ['offer', 'Products / services', 'e.g. Tiffins, catering, meal plans', 'para'],
    // 🌟 the same vision and mission as in Vision and Goals (the business's statement there): edited in either place
    ['vision', 'Vision', 'Where it’s headed, what it will become', 'para'], ['mission', 'Mission', 'What it does each day to get there', 'para'], ['staff', 'Team size', 'e.g. 12', 'text'],
  ]],
  ['📞 Contact', [
    // 📍 searched with Google Maps: city, state, PIN code and country are filled from it on saving (as in Places)
    ['addr', 'Google Maps location', 'Search the address, or paste a Google Maps link', 'maps'],
    // 🏠 the full postal address as you write it (copied in one go, e.g. for invoices and forms)
    ['fullAddr', 'Full address', 'Shop / office no., building, street, area, city, PIN', 'para'], ['city', 'City', 'e.g. Gurugram', 'text'], ['state', 'State', 'e.g. Haryana', 'text'], ['pin', 'PIN code', 'e.g. 122002', 'text'], ['country', 'Country', 'e.g. India', 'text'], ['phone', 'Phone', 'e.g. 98765 43210', 'tel'],
    ['email', 'Email', 'hello@yourbusiness.com', 'email'], ['hours', 'Working hours', 'e.g. Mon–Sat, 10 AM – 8 PM', 'text'],
  ]],
  ['📜 Registration', [
    ['legal', 'Legal name', 'As registered', 'text'], ['regType', 'Business type', 'e.g. Sole proprietorship, LLP, Pvt Ltd', 'text'],
    ['gstin', 'GSTIN', '15 characters', 'text'], ['pan', 'PAN', '10 characters', 'text'], ['cin', 'CIN / registration no.', '', 'text'],
  ]],
  ['🌐 Online', [
    ['web', 'Website', 'https://…', 'url'], ['ig', 'Instagram', 'https://instagram.com/…', 'url'], ['li', 'LinkedIn', 'https://linkedin.com/company/…', 'url'], ['fb', 'Facebook', 'https://facebook.com/…', 'url'],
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
          {bizs.map((b: any) => <button key={b.id} type="button" role="tab" aria-selected={b === cur} className={b === cur ? 'on' : ''} onClick={() => setPick(String(b.id))}><span className="withpic">{b.logo ? <AttImg att={b.logo} alt="" className="logo" /> : <span aria-hidden="true">🏢</span>}{b.name || 'Business'}</span></button>)}
        </div>
      ) : null}
      <BusinessProfile key={cur.id} b={cur} />
    </>
  );
}

function BusinessProfile({ b }: { b: any }) {
  const { S, list, patch, setKey } = useStore();
  const nav = useContext(NavCtx);
  const [note, setNote] = useState('');
  // 🌟 vision and mission live in Vision and Goals (this business's statement); an older one kept here shows until saved there
  const stmt = statementOf(S, String(b.id));
  const valOf = (k: string) => String((k === 'vision' || k === 'mission' ? stmt[k as 'vision' | 'mission'] || b[k] : b[k]) || '');
  // the form starts afresh when Google fills the address parts, so they show
  const [formKey, setFormKey] = useState(0);
  const [fullAddr, setFullAddr] = useState(String(b.fullAddr || ''));
  const [brief, setBrief] = useState(String(b.brief || ''));
  // 🏭 the same choices as an organization's business nature (and any typed before)
  const natures = [...new Set([...list('bnat').map((x: any) => String(x.name || '').trim()), ...((C.ven.f.find((f) => f.n === 'bnature')?.o || []) as string[]), ...list('ven').flatMap((x: any) => naturesOf(x.bnature)), ...list('biz').map((x: any) => String(x.bnature || '').trim())].filter(Boolean))];
  const id = b.id, month = today().slice(0, 7);
  const cons = list('con').filter((c: any) => inBiz(c, id) && !c.arch);
  // the same tests as Relationships › Team and Customers
  const team = cons.filter((c: any) => hasWorkRole(c, 'Team') || c.teamStatus);
  const customers = cons.filter((c: any) => isBizRel(c, 'Customer'));
  const vendors = list('ven').filter((v: any) => inBiz(v, id) && !v.arch);
  const goals = list('goal').filter((g: any) => inBiz(g, id) && g.status !== 'Completed');
  const inMonth = (r: any) => String(r.date || '').startsWith(month) && inBiz(r, id);
  const moneyIn = list('inc').filter(inMonth).reduce((a: number, r: any) => a + (+r.amt || 0), 0);
  const moneyOut = list('exp').filter(inMonth).reduce((a: number, r: any) => a + (+r.amt || 0), 0);
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const v: any = Object.fromEntries([...new FormData(e.currentTarget)].map(([k, x]) => [k, String(x).trim()]));
    // numbers stay numbers; partners are a list
    (['stake', 'invest'] as const).forEach((n) => { v[n] = v[n] === '' ? '' : +v[n]; });
    v.partners = String(v.partners || '').split(',').map((x: string) => x.trim()).filter(Boolean);
    // 🌟 vision and mission saved as the business's statement in Vision and Goals
    const [sk, sv] = savedStatement(S, String(id), { ...stmt, vision: v.vision || '', mission: v.mission || '' });
    setKey(sk, sv);
    delete v.vision; delete v.mission;
    patch('biz', id, { ...v, edited: new Date().toISOString() });
    // 🌍 a new or changed address fills city, state, PIN code and country from Google (else only the empty ones)
    const moved = !!v.addr && v.addr !== (b.addr || '');
    const empty = ['city', 'state', 'pin', 'country'].filter((n) => !String(v[n] || '').trim());
    if (v.addr && (moved || empty.length)) void regionOfPlace(v.addr).then((g: any) => {
      if (!g) return;
      const fill = Object.fromEntries(['city', 'state', 'pin', 'country'].filter((n) => g[n] && (moved || empty.includes(n))).map((n) => [n, g[n]]));
      if (Object.keys(fill).length) { patch('biz', id, fill); setFormKey((x) => x + 1); }
    });
    setNote('Business profile saved ✓');
    setTimeout(() => setNote(''), 3000);
  };
  const links = SECTIONS[3][1].filter(([k]) => k !== 'web' && b[k]);
  return (
    <>
      <div className="card pf-head">
        {b.logo ? <AttImg att={b.logo} alt="" className="pf-avatar" /> : <div className="pf-avatar" aria-hidden="true">🏢</div>}
        <div className="pf-id">
          <h3>{b.name || 'Business'}</h3>
          <div className="mu">{[b.tagline, b.bnature || b.industry].filter(Boolean).join(' · ') || 'Add a tagline and business nature below'}</div>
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
      <form key={formKey} onSubmit={save} className="bizprof">
        {SECTIONS.map(([title, fs]) => (
          <Card key={title} title={title}>
            <div className="bizprof-grid">
              {fs.map(([k, l, ph, t]) => (
                <label key={k} className={t === 'para' || t === 'maps' ? 'wide' : undefined}>
                  {l}
                  {t === 'maps' ? <AddressInput f={{ n: k, l, ic: '📍', t: 'text', maps: true, opt: true, ph } as any} initial={String(b[k] || '')} />
                    : t === 'nature' ? <><input name={k} list="bizprof-nature" defaultValue={b.bnature || b.industry || ''} placeholder={ph} /><datalist id="bizprof-nature">{natures.map((x) => <option key={x} value={x} />)}</datalist></>
                    : t === 'para' && k === 'fullAddr'
                      // 🏠 always copyable: what's typed now, saved or not
                      ? <span className="inwrap"><textarea name={k} rows={3} value={fullAddr} onChange={(e) => setFullAddr(e.target.value)} placeholder={ph} /><CopyBtn text={fullAddr} label="Copy Full address" /></span>
                    : t === 'para' && k === 'brief'
                      ? <span className="inwrap"><textarea name={k} rows={3} value={brief} onChange={(e) => setBrief(e.target.value)} placeholder={ph} /><CopyBtn text={brief} label="Copy Business brief" /></span>
                    : t === 'para' ? <textarea name={k} rows={3} defaultValue={valOf(k)} placeholder={ph} />
                    // 📋 links, email and phone can be copied (what's saved)
                    : <span className="inwrap"><input name={k} type={t === 'text' ? 'text' : t} defaultValue={b[k] || ''} placeholder={ph} />{['url', 'email', 'tel'].includes(t) && b[k] ? <CopyBtn text={String(b[k])} label={`Copy ${l}`} /> : null}</span>}
                </label>
              ))}
            </div>
          </Card>
        ))}
        {/* 🤝 who owns it and how much went in: edited here too (the same as in Work › Business) */}
        <Card title="🤝 Ownership">
          <div className="bizprof-grid">
            <label>Your role
              <select name="role" defaultValue={b.role || ''}>
                <option value="">—</option>
                {['Founder', 'Co-founder', 'Owner', 'Partner', 'Director', 'Investor', ...(b.role && !['Founder', 'Co-founder', 'Owner', 'Partner', 'Director', 'Investor'].includes(b.role) ? [b.role] : [])].map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            </label>
            <label>Ownership (%)<input name="stake" type="number" min="0" max="100" step="any" defaultValue={b.stake ?? ''} placeholder="e.g. 60" /></label>
            <label>Money invested<input name="invest" type="number" min="0" step="any" defaultValue={b.invest ?? ''} placeholder="e.g. 500000" /></label>
            <label className="wide">Partners / co-founders<input name="partners" defaultValue={([] as any[]).concat(b.partners ?? []).join(', ')} placeholder="Names, separated by commas" /></label>
            <label className="wide">Notes<textarea name="notes" rows={3} defaultValue={b.notes || ''} /></label>
          </div>
        </Card>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}><button className="btn">Save business profile</button>{note ? <span role="status" className="mu">{note}</span> : null}</div>
      </form>
    </>
  );
}
