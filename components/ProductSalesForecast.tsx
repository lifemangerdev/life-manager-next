'use client';

import { useState } from 'react';
import { ticks } from '@/lib/curve';
import { useStore } from '@/lib/store';
import { moneyFine } from '@/lib/util';
import { Card, Pie } from './ui';

const ORDER_COUNTS = [1, 10, 20, 30, 40, 50, 60, 70];
const VIEWS = ['Table', 'Bar Graph', 'Graph', 'Pie'] as const;
const compactAmount = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 });
type ChartPoint = { orders: number; amount: number };

function ForecastLine({ points, title }: { points: ChartPoint[]; title: string }) {
  const orderTicks = ticks(points[points.length - 1].orders);
  const amountTicks = ticks(Math.max(1, points[points.length - 1].amount));
  const x = (orders: number) => 72 + 610 * (orders / orderTicks[orderTicks.length - 1]);
  const y = (amount: number) => 200 - 182 * (amount / amountTicks[amountTicks.length - 1]);

  return (
    <div className="tw">
      <svg viewBox="0 0 720 250" width="100%" style={{ display: 'block', minWidth: 420 }} role="img" aria-label={`${title} by orders per day`}>
        {amountTicks.map((amount) => <g key={amount}>
          <line x1="72" x2="682" y1={y(amount)} y2={y(amount)} className="cv-grid" />
          <text x="64" y={y(amount) + 4} textAnchor="end" className="cv-ax">{compactAmount.format(amount)}</text>
        </g>)}
        {orderTicks.map((orders) => <text key={orders} x={x(orders)} y="220" textAnchor="middle" className="cv-ax">{compactAmount.format(orders)}</text>)}
        <text x="377" y="244" textAnchor="middle" className="cv-ax">Orders per day</text>
        <polyline points={points.map(({ orders, amount }) => `${x(orders)},${y(amount)}`).join(' ')} className="cv-line" />
        {points.map(({ orders, amount }) => <circle key={orders} cx={x(orders)} cy={y(amount)} r="4" className="cv-dot" role="img" tabIndex={0}
          aria-label={`${orders} orders per day: ${moneyFine(amount)}`}><title>{orders} orders per day · {moneyFine(amount)}</title></circle>)}
      </svg>
    </div>
  );
}

export function ProductSalesForecast() {
  const { S, setKey } = useStore();
  const [customOrder, setCustomOrder] = useState('');
  const [orderError, setOrderError] = useState('');
  const [view, setView] = useState<typeof VIEWS[number]>('Table');
  const [period, setPeriod] = useState<'Daily' | 'Monthly'>('Monthly');
  const saved = S.productSalesForecast;
  const settings = {
    product: saved?.product ?? '',
    price: saved?.price ?? '299',
    days: saved?.days ?? '22',
    hits: saved?.hits ?? {},
  };
  const update = (changes: Partial<typeof settings>) => setKey('productSalesForecast', (current: typeof saved) => ({ ...current, ...changes }));
  const customOrders: number[] = saved?.customOrders ?? [];
  const orderCounts = [...ORDER_COUNTS, ...customOrders].sort((a, b) => a - b);
  const price = Math.max(0, Number(settings.price) || 0);
  const days = Math.min(31, Math.max(0, Math.floor(Number(settings.days) || 0)));
  const forecast = orderCounts.map((orders) => ({ orders, daily: orders * price, monthly: orders * price * days }));
  const points = forecast.map(({ orders, daily, monthly }) => ({ orders, amount: period === 'Daily' ? daily : monthly }));
  const chartTitle = period === 'Daily' ? 'Daily sales' : `Monthly sales (${days} days)`;
  const maxAmount = points[points.length - 1].amount || 1;

  const hit = (orders: number, period: 'daily' | 'monthly') => {
    const key = `${period}-${orders}`;
    return <input type="checkbox" aria-label={`${period === 'daily' ? 'Daily' : 'Monthly'} target hit for ${orders} orders per day`}
      checked={!!settings.hits[key]} onChange={(e) => update({ hits: { ...settings.hits, [key]: e.target.checked } })} />;
  };

  return (
    <Card>
      <div className="bulk-grid">
        <label>Product name<input value={settings.product} placeholder="e.g. Meal" onChange={(e) => update({ product: e.target.value })} /></label>
        <label>Price per product (all inclusive)<input type="number" min="0" step="0.01" inputMode="decimal"
          value={settings.price} onChange={(e) => update({ price: e.target.value })} /></label>
        <label>Selling days per month<input type="number" min="1" max="31" step="1" inputMode="numeric"
          value={settings.days} onChange={(e) => update({ days: e.target.value })} /></label>
      </div>
      <form className="bulk-grid" onSubmit={(e) => {
        e.preventDefault();
        const count = Number(customOrder);
        if (!Number.isSafeInteger(count) || count < 1) {
          setOrderError('Enter a positive whole number of orders.');
          return;
        }
        if (orderCounts.includes(count)) {
          setOrderError('This order count is already in the forecast.');
          return;
        }
        setKey('productSalesForecast', (current: typeof saved) => ({
          ...current,
          customOrders: [...new Set([...(current?.customOrders ?? []), count])],
        }));
        setCustomOrder('');
        setOrderError('');
      }}>
        <label>Custom orders per day
          <input type="number" min="1" step="1" inputMode="numeric" required value={customOrder}
            onChange={(e) => { setCustomOrder(e.target.value); setOrderError(''); }} />
        </label>
        <div style={{ alignSelf: 'end' }}><button type="submit" className="fclear">＋ Add order count</button></div>
        {orderError ? <span role="alert">{orderError}</span> : null}
      </form>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        <div className="vtog" role="group" aria-label="Sales forecast view">
          {VIEWS.map((option) => <button key={option} type="button" className={option === view ? 'on' : ''} aria-pressed={option === view}
            onClick={() => setView(option)}>{option}</button>)}
        </div>
        {view !== 'Table' ? <div className="vtog" role="group" aria-label="Sales period">
          {(['Daily', 'Monthly'] as const).map((option) => <button key={option} type="button" className={option === period ? 'on' : ''} aria-pressed={option === period}
            onClick={() => setPeriod(option)}>{option}</button>)}
        </div> : null}
      </div>
      {view === 'Table' ? <div className="tw sales-forecast-table">
        <table aria-label={settings.product ? `Sales forecast for ${settings.product}` : 'Product sales forecast'}>
          <thead><tr>
            <th scope="col">Orders per day</th>
            <th scope="col">Amount per day</th>
            <th scope="col">Daily hit?</th>
            <th scope="col">Amount per month ({days} days)</th>
            <th scope="col">Monthly hit?</th>
          </tr></thead>
          <tbody>{forecast.map(({ orders, daily, monthly }) => (
            <tr key={orders}>
              <th scope="row">{orders}</th>
              <td>{moneyFine(daily, 0)}</td>
              <td>{hit(orders, 'daily')}</td>
              <td>{moneyFine(monthly, 0)}</td>
              <td>{hit(orders, 'monthly')}</td>
            </tr>
          ))}</tbody>
        </table>
      </div> : view === 'Pie' ? (
        <Pie title={`${chartTitle} by order scenario`} data={Object.fromEntries(points.map(({ orders, amount }) => [`${orders} orders/day`, amount]))}
          fmt={moneyFine} showAllSlices showTotal={false} />
      ) : (
        <section aria-label={chartTitle}>
          <h3>{chartTitle}</h3>
          {view === 'Graph' ? <ForecastLine points={points} title={chartTitle} /> : (
            <div className="hb">
              {points.map(({ orders, amount }) => (
                <div className="hb-row" key={orders}>
                  <span>{orders} orders/day</span>
                  <span className="hb-track" aria-hidden="true">{amount > 0 ? <i style={{ width: `${(amount / maxAmount) * 100}%` }} /> : null}</span>
                  <b className="hb-v">{moneyFine(amount)}</b>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </Card>
  );
}
