'use client';
import { useStore } from '@/lib/store';
import { money } from '@/lib/util';
import { Hint, Crud, GroupedCards, AttImg, setFieldValue } from '../Crud';
import { Stat, Stats, Tabbed } from '../ui';
import { SocialMedia } from './photos';
import { MarketingNotes } from './notes';
import { Calendar } from './planner';

/**
 * 📣 Marketing (Work mode): 📣 social media content to post (photos with platforms, status and post date) and 🎯
 * campaigns (goal, channels, dates, budget and spend, leads, sales, results).
 */
export function Marketing() {
  return (
    <Tabbed
      label="📣 Social media"
      aliases={{ 'target-audience': 'customer-persona' }}
      main={<><Hint>Content saved for posting: add the photo, its post copy, the platforms and when to post it, then move it from 💡 Idea to ✅ Ready, 📅 Scheduled and 🚀 Posted.</Hint><SocialMedia /></>}
      more={[
        ['🎯 Campaigns', <Campaigns key="camp" />],
        ['📡 Channels', <MarketingList key="mchan" k="mchan" add="Add channel" hint="Where you reach customers: owned (your Instagram, website), paid (ads), earned (word of mouth), partners and offline. What each costs and brings in a month." empty="No channels yet: add one, e.g. Instagram or Google Ads." />],
        ['🧭 Touchpoints', <MarketingList key="touch" k="touch" add="Add touchpoint" hint="Every place a customer meets the business, from first hearing of it to telling friends: the signboard, the WhatsApp reply, the packaging. How good each is now, and what to improve." empty="No touchpoints yet: add one, e.g. Shop signboard or Delivery packaging." group="stage" />],
        ['📚 Words', <MarketingWords key="words" />],
        ['👥 Customer Persona', <MarketingList key="aud" k="aud" add="Add customer persona" hint="Describe a typical customer, their goals, pain points and where you can reach them." empty="No customer personas yet." />],
        ['Content Calendar', <Calendar contentOnly key="content-calendar" />],
        ['Notes', <MarketingNotes key="notes" />],
      ]}
    />
  );
}

function Campaigns() {
  const { list } = useStore();
  const rows = list('camp');
  const sum = (n: string) => rows.reduce((a: number, r: any) => a + (+r[n] || 0), 0);
  const spent = sum('spent'), sales = sum('sales'), leads = sum('leads');
  return (
    <>
      <Hint>What you run to bring in customers: its goal, channels and dates, what it cost, and what it brought in.</Hint>
      {rows.length ? (
        <Stats>
          <Stat l="🚦 Running" v={rows.filter((r: any) => r.cstatus === 'Running').length} s={`${rows.length} in all`} />
          <Stat l="💸 Spent" v={money(spent)} s={`of ${money(sum('budget'))} budgeted`} />
          <Stat l="🎯 Leads" v={leads} s={leads && spent ? `${money(spent / leads)} a lead` : undefined} />
          <Stat l="🛒 Sales" v={sales} s={sales && spent ? `${money(spent / sales)} a sale` : undefined} />
        </Stats>
      ) : null}
      <Crud k="camp" editable pinnable editInName copyNames photoInTitle confirmDelete="campaign" addLabel="Add campaign"
        defaults={{ side: 'Professional' }} empty="No campaigns yet: add one, e.g. a festival offer or a launch week." />
    </>
  );
}

/** 📡 / 🧭 / 👥 a marketing list (work: kept on the 💼 side), with a "By stage" view for touchpoints. */
function MarketingList({ k, add, hint, empty, group }: { k: string; add: string; hint: string; empty: string; group?: string }) {
  const { list } = useStore();
  return (
    <>
      <Hint>{hint}</Hint>
      <Crud k={k} editable pinnable
        // 💻 a channel's app picked: its name fills the Channel name, if that's still empty
        onChange={k === 'mchan' ? (form, name) => { if (name !== 'sw') return; const el = form.elements as any, app = list('sw').find((x: any) => String(x.id) === String(el.sw?.value || '')); if (app?.name && el.name && !String(el.name.value || '').trim()) setFieldValue(el.name, app.name); } : undefined} editInName copyNames photoInTitle confirmDelete={add.replace(/^Add /, '')} addLabel={add} defaults={{ side: 'Professional' }} empty={empty}
        ownView={group ? { label: 'By journey stage', ic: '🪜', render: (rows, act) => <GroupedCards k={k} rows={rows} groupOf={(r) => r[group] || ''} none="No stage" groupLabel={(g) => <>🪜 {g}</>} onOpen={act.edit} img={(r) => (r.photo ? <AttImg att={r.photo} alt="" className="logo" /> : <span className="logo-ic" aria-hidden="true">🧭</span>)} /> } : undefined} />
    </>
  );
}

/** 📚 Marketing › Words: the words in your word list that are about marketing (by subject, area or tag); added here, a word gets the Marketing subject. */
// (the word itself too, e.g. “Marketing mix”, “Content marketing”)
export const isMarketingWord = (w: any) => [w?.word, w?.subj, w?.area, w?.tags].flatMap((v) => ([] as any[]).concat(v ?? [])).some((x) => /marketing|branding|advertis|sales|seo/i.test(String(x)));
function MarketingWords() {
  return (
    <>
      <Hint>Words from your word list about marketing: the word itself, or its subject, life area or tag, has marketing, branding, advertising, sales or SEO in it. One added here gets the Marketing subject.</Hint>
      <Crud k="word" editable photoInTitle quickAdd anySide confirmDelete="word" addLabel="Add word" filter={isMarketingWord} defaults={{ subj: 'Marketing' }} empty="No marketing words yet: add one, e.g. Funnel or Brand equity." />
    </>
  );
}
