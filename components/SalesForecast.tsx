'use client';
import { useState } from 'react';
import { useStore } from '@/lib/store';
import { inBiz } from '@/lib/config';
import { customersFor, firstMonthAt, forecast } from '@/lib/forecast';
import { money, today } from '@/lib/util';
import { monthlyCost } from './pages/finance';
import { Card, Empty, Stat, Stats } from './ui';

const KEY = 'forecast';
const monthLabel = (n: number) => { const t = today(); const d = new Date(+t.slice(0, 4), +t.slice(5, 7) - 1 + n, 1); return d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }); };

/** 📈 Subscription sales forecast for a business: what you expect to sell, against its own budget. */
export function SalesForecast() {
  const { S, list, setKey } = useStore();
  const bizs = list('biz').filter((b: any) => !['Closed', 'Sold'].includes(b.status));
  const [bizId, setBizId] = useState(String(bizs[0]?.id ?? ''));
  const biz = bizs.find((b: any) => String(b.id) === bizId);
  if (!biz) return <Empty>Add a business in Work › Business to forecast its sales.</Empty>;
  const saved = (S[KEY] || {})[bizId] || {};
  const v = { start: saved.start ?? (+biz.customers || 0), joins: saved.joins ?? 0, churn: saved.churn ?? 5, price: saved.price ?? 0, months: saved.months ?? 12 };
  const set = (k: string, x: string) => setKey(KEY, { ...(S[KEY] || {}), [bizId]: { ...v, [k]: Math.max(0, +x || 0) } });
  // costs from this business's budget: variable ones shared over its active customers, one-time ones left out
  const items = list('bud').filter((b: any) => !b.arch && inBiz(b, bizId));
  const exps = list('exp');
  const variable = items.filter((b: any) => b.ctype === 'Variable cost');
  const fixed = items.filter((b: any) => b.ctype !== 'Variable cost').reduce((n: number, b: any) => n + monthlyCost(b, exps), 0);
  const perCustomer = +biz.customers ? variable.reduce((n: number, b: any) => n + monthlyCost(b, exps), 0) / +biz.customers : 0;
  const rows = forecast({ ...v, fixed, perCustomer });
  const last = rows[rows.length - 1], even = firstMonthAt(rows), goal = +S.earnGoal || 0, atGoal = goal ? firstMonthAt(rows, goal) : 0;
  const total = rows.reduce((n, r) => n + r.profit, 0);
  const need = customersFor({ price: v.price, fixed, perCustomer });
  const box = (k: keyof typeof v, l: string, ph = '0') => <label key={k}>{l}<input type="number" min="0" inputMode="decimal" value={v[k] || ''} placeholder={ph} onChange={(e) => set(k, e.target.value)} /></label>;
  return (
    <>
      <Card title="📈 Subscription sales forecast">
        {bizs.length > 1 ? <label style={{ display: 'block', marginBottom: 10 }}>🏢 Business<select value={bizId} onChange={(e) => setBizId(e.target.value)}>{bizs.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label> : <p className="mu" style={{ marginTop: 0 }}>🏢 {biz.name}</p>}
        <div className="bulk-grid">
          {box('price', '💵 Subscription price per month')}
          {box('start', '👥 Active customers now')}
          {box('joins', '➕ New customers per month')}
          {box('churn', '➖ Customers leaving per month (%)')}
          {box('months', '📅 Months to forecast (up to 60)', '12')}
        </div>
        <p className="mu" style={{ margin: 0, fontSize: 13 }}>Costs come from its budget: <b>{money(Math.round(fixed))}</b> fixed a month, and <b>{money(Math.round(perCustomer))}</b> per customer from its {variable.length} variable cost{variable.length === 1 ? '' : 's'}{variable.length && !+biz.customers ? ' (enter Active customers on its Budget tab to include these)' : ''}. One-time costs aren’t included.</p>
      </Card>
      {v.price ? (
        <>
          <Stats>
            <Stat l={`Customers in ${v.months || 12} months`} v={Math.round(last.customers).toLocaleString('en-IN')} />
            <Stat l="Monthly revenue by then" v={money(Math.round(last.revenue))} />
            <Stat l="Monthly cost by then" v={money(Math.round(last.cost))} s="from its budget" />
            <Stat l="Monthly profit by then" v={money(Math.round(last.profit))} s="revenue − monthly cost" c={last.profit < 0 ? 'var(--rd)' : undefined} />
            <Stat l={`Total profit over ${rows.length} months`} v={money(Math.round(total))} c={total < 0 ? 'var(--rd)' : undefined} />
            <Stat l="Breaks even" v={even ? monthLabel(even) : 'Not in this period'} s={need ? `at ${need.toLocaleString('en-IN')} customers` : 'Price doesn’t cover the cost per customer'} />
            {goal ? <Stat l={`Reaches ${money(goal)} a month`} v={atGoal ? monthLabel(atGoal) : 'Not in this period'} s="your ideal earning goal" /> : null}
          </Stats>
          <Card>
            <div className="tw"><table><thead><tr><th>Month</th><th>Customers</th><th>Revenue</th><th>Monthly cost</th><th>Profit</th></tr></thead><tbody>
              {rows.map((r) => <tr key={r.month}><td>{monthLabel(r.month)}</td><td>{Math.round(r.customers).toLocaleString('en-IN')}</td><td>{money(Math.round(r.revenue))}</td><td>{money(Math.round(r.cost))}</td><td style={r.profit < 0 ? { color: 'var(--rd)' } : undefined}>{money(Math.round(r.profit))}</td></tr>)}
            </tbody></table></div>
          </Card>
        </>
      ) : <Empty>Enter your subscription price to see the forecast.</Empty>}
    </>
  );
}
