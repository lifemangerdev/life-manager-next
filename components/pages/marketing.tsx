'use client';
import { useId } from 'react';
import { ALL_BIZ, ALL_BIZ_LABEL, inBiz, jobLabel } from '@/lib/config';
import { useLocalPreference } from '@/lib/useLocalPreference';
import { useStore } from '@/lib/store';
import { money } from '@/lib/util';
import { Hint, Crud, SearchPick, GroupedCards, AttImg, workPickOptions } from '../Crud';
import { Stat, Stats, Tabbed, useScopedList } from '../ui';
import { SocialMedia } from './photos';
import { MarketingNotes } from './notes';
import { Calendar } from './planner';

/**
 * 📣 Marketing (Work mode): 📣 social media content to post (photos with platforms, status and post date) and 🎯
 * campaigns (goal, channels, dates, budget and spend, leads, sales, results).
 */
export function Marketing() {
  const { list } = useStore();
  const [selected, setSelected] = useLocalPreference('lifemgr-marketing-owner', ALL_BIZ);
  const tabsId = useId();
  const owners = workPickOptions(list, [
    ...list('biz').filter(b => !b.arch && !b.noTab)
      .map((b): [string, string] => [String(b.id), `🏢 ${b.name || 'Business'}`]),
    ...list('wk').filter(job => !job.arch)
      .map((job): [string, string] => [`wk:${job.id}`, jobLabel(job)]),
  ]);
  const active = owners.some(owner => owner.v === selected) ? selected : ALL_BIZ;
  const owner = active === ALL_BIZ ? '' : active;
  const tabs = [{ v: ALL_BIZ, l: ALL_BIZ_LABEL, img: undefined }, ...owners];
  const tabId = (value: string) => `${tabsId}-${value}`;
  return (
    <>
      {owners.length ? <div className="sub marketing-owner-tabs" role="tablist" aria-label="Business or job">
        {tabs.map(({ v, l, img }, index) => (
          <button key={v} id={tabId(v)} type="button" role="tab" aria-selected={v === active}
            aria-controls={tabsId} tabIndex={v === active ? 0 : -1} className={v === active ? 'on' : ''}
            onClick={() => setSelected(v)}
            onKeyDown={(event) => {
              const last = tabs.length - 1;
              const next = event.key === 'Home' ? 0 : event.key === 'End' ? last
                : event.key === 'ArrowLeft' ? (index + last) % tabs.length
                : event.key === 'ArrowRight' ? (index + 1) % tabs.length : null;
              if (next === null) return;
              event.preventDefault();
              setSelected(tabs[next].v);
              document.getElementById(tabId(tabs[next].v))?.focus();
            }}>
            {img ? <AttImg att={img} alt="" className="marketing-owner-logo" /> : null}
            {l}
          </button>
        ))}
      </div> : null}
      <div id={tabsId} role={owners.length ? 'tabpanel' : undefined} aria-labelledby={owners.length ? tabId(active) : undefined}>
        <Tabbed
          label="🗺️ Overview"
          aliases={{ 'target-audience': 'customer-persona' }}
          main={(open) => <MarketingOverview owner={owner} open={open} />}
          more={[
            ['📣 Social media', <><Hint>Content saved for posting: add the photo, its post copy, the platforms and when to post it, then move it from 💡 Idea to ✅ Ready, 📅 Scheduled and 🚀 Posted.</Hint><SocialMedia key={owner} biz={owner} /></>],
            ['🎯 Campaigns', <Campaigns key={`camp:${owner}`} owner={owner} />],
            ['📡 Channels', <Channels owner={owner} />],
            ['🧭 Touchpoints', <MarketingList key={`touch:${owner}`} owner={owner} k="touch" add="Add touchpoint" hint="Every place a customer meets the business, from first hearing of it to telling friends: the signboard, the WhatsApp reply, the packaging. How good each is now, and what to improve." empty="No touchpoints yet: add one, e.g. Shop signboard or Delivery packaging." group="stage" />],
            ['♟️ Strategy', <MarketingStrategy />],
            ['📚 Words', <MarketingWords key="words" />],
            ['🔍 Keywords, Search Query', <Crud key={`keyword:${owner}`} k="marketingKeyword" editable pinnable
              filter={owner ? row => inBiz(row, owner) : undefined}
              defaults={{ side: 'Professional', kind: 'Keyword', ...(owner ? { biz: owner } : {}) }}
              confirmDelete="keyword or search query" addLabel="Add keyword or search query"
              empty="No keywords or search queries saved yet." />],
            ['👥 Customer Persona', <MarketingList key={`aud:${owner}`} owner={owner} k="aud" add="Add customer persona" hint="Describe a typical customer, their goals, pain points and where you can reach them." empty="No customer personas yet." />],
            ['🛠️ Tools', <MarketingList key={`tools:${owner}`} owner={owner} k="marketingTool" add="Add tool"
              empty="No marketing tools saved yet." />],
            ['Content Calendar', <Calendar contentOnly contentOwner={owner} key={`content-calendar:${owner}`} />],
            ['Notes', <MarketingNotes key={`notes:${owner}`} owner={owner} />],
          ]}
        />
      </div>
    </>
  );
}

function MarketingOverview({ owner, open }: { owner: string; open: (label: string) => void }) {
  const list = useScopedList();
  const rows = (key: string) => list(key).filter(row => !row.arch && (!owner || inBiz(row, owner)));
  const campaigns = rows('camp');
  const running = campaigns.filter(row => row.cstatus === 'Running').length;
  const sections = [
    ['🎯 Campaigns', campaigns.length, `${running} running`],
    ['📡 Channels', rows('mchan').length],
    ['🧭 Touchpoints', rows('touch').length],
    ['🔍 Keywords, Search Query', rows('marketingKeyword').length],
    ['👥 Customer Persona', rows('aud').length],
    ['🛠️ Tools', rows('marketingTool').length],
  ] as const;
  return (
    <>
      <div className="an-grid" aria-label="Marketing totals">
        {sections.map(([label, count, detail]) => <Stat key={label} l={label} v={count} s={detail} onClick={() => open(label)} />)}
      </div>
      <div className="sub" aria-label="More marketing sections">
        {['📣 Social media', 'Content Calendar', '♟️ Strategy', '📚 Words', 'Notes'].map(label => (
          <button type="button" key={label} onClick={() => open(label)}>{label}</button>
        ))}
      </div>
    </>
  );
}

function Campaigns({ owner }: { owner: string }) {
  const { list } = useStore();
  const matches = (row: any) => !owner || inBiz(row, owner);
  const rows = list('camp').filter(matches);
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
        filter={matches} defaults={{ side: 'Professional', ...(owner ? { biz: owner } : {}) }} empty="No campaigns yet: add one, e.g. a festival offer or a launch week." />
    </>
  );
}

function Channels({ owner }: { owner: string }) {
  const channels = (mode = '') => (
    <MarketingList key={`${owner}:${mode}`} owner={owner} k="mchan" mode={mode} add="Add channel"
      hint="Where you reach customers: owned (your Instagram, website), paid (ads), earned (word of mouth), partners and offline. What each costs and brings in a month."
      empty={mode ? `No ${mode} channels yet.` : 'No channels yet: add one, e.g. Instagram or Google Ads.'} />
  );
  return <Tabbed label="All" main={channels()} more={[
    ['🌐 Online', channels('🌐 Online')],
    ['🏪 Offline', channels('🏪 Offline')],
  ]} />;
}

/** 📡 / 🧭 / 👥 a marketing list (work: kept on the 💼 side), with a "By stage" view for touchpoints. */
function MarketingList({ owner, k, add, hint, empty, group, mode }: { mode?: string; owner: string; k: string; add: string; hint?: string; empty: string; group?: string }) {
  return (
    <>
      {hint ? <Hint>{hint}</Hint> : null}
      <Crud k={k} editable pinnable filter={row => (!owner || inBiz(row, owner)) && (!mode || row.mode === mode)}
        prepEdit={k === 'mchan' ? row => row.channelSource == null && row.sw
          ? { ...row, channelSource: `sw:${row.sw}` } : row : undefined} editInName copyNames photoInTitle confirmDelete={add.replace(/^Add /, '')} addLabel={add} defaults={{ side: 'Professional', ...(mode ? { mode } : {}), ...(owner ? { biz: owner } : {}) }} empty={empty}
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

const strategySubject = 'Marketing Strategy';
const subjectsOf = (word: any): string[] => Array.isArray(word.subj) ? word.subj : word.subj ? [word.subj] : [];
const isStrategy = (word: any) => subjectsOf(word).some(subject => /^(marketing )?strategy$/i.test(String(subject).trim()));

function MarketingStrategy() {
  const { list, patch, readOnly } = useStore();
  const words = list('word');
  return (
    <>
      <Hint>Words with the Strategy or Marketing Strategy subject appear here. Remove the subject to unlink a word. Deleting a word also removes it from Words.</Hint>
      {!readOnly && <div className="lbar">
        <SearchPick label="Link an existing word" none="Link an existing word" value=""
          opts={words.filter(word => !word.arch && !isStrategy(word)).map(word => ({
            v: String(word.id), l: word.word, img: word.photo,
          }))}
          onPick={id => {
            const word = words.find(row => String(row.id) === id);
            if (word && !isStrategy(word)) patch('word', word.id, {
              subj: [...subjectsOf(word), strategySubject], edited: new Date().toISOString(),
            });
          }} />
      </div>}
      <Crud k="word" editable photoInTitle anySide confirmDelete="word" addLabel="Add strategy"
        filter={isStrategy} defaults={{ subj: [strategySubject] }} empty="Link a word or add a strategy to get started." />
    </>
  );
}
