'use client';
import { useStore } from '@/lib/store';
import { money } from '@/lib/util';
import { Hint, Crud } from '../Crud';
import { Stat, Stats, Tabbed } from '../ui';
import { SocialMedia } from './photos';

/**
 * 📣 Marketing (Work mode): 📣 social media content to post (photos with platforms, status and post date) and 🎯
 * campaigns (goal, channels, dates, budget and spend, leads, sales, results).
 */
export function Marketing() {
  return (
    <Tabbed
      label="📣 Social media"
      main={<><Hint>Content saved for posting: add the photo, its post copy, the platforms and when to post it, then move it from 💡 Idea to ✅ Ready, 📅 Scheduled and 🚀 Posted.</Hint><SocialMedia /></>}
      more={[['🎯 Campaigns', <Campaigns key="camp" />]]}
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
