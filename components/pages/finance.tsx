'use client';
import { incomeDebtDetails, newIncomeDebt, tracksIncomeDebt } from '@/lib/incomeDebts';
import { debtBalance, debtDeadlineStatus, debtName } from '@/lib/debts';
import { activityNamed, actLists } from '@/lib/activityList';
import { budgetEmi, budgetEmiAmount, budgetEmiTotalAmount, budgetPayType, emiCount } from '@/lib/budgetEmi';
import { budgetBaseUnitPrice, budgetUnitPriceText } from '@/lib/baseUnitPrice';
import { expenseGstRate, gstAmounts } from '@/lib/expenseGst';
import { expensePhoto } from '@/lib/expensePhoto';
import { serviceMode } from '@/lib/serviceMode';
import { budgetAreaChanges } from '@/lib/budgetAreaSync';
import { curvePath, ticks } from '@/lib/curve';
import { expHead } from '@/lib/accounts';
import { sheetToPDF, toCSV } from '@/lib/export';
import { applyBankDeltas, bankDeltas, bankInterestEstimate, holderMove } from '@/lib/bankflow';
import { CASH, transferCash, transferDeltas } from '@/lib/transfers';
import { TxCurve } from '../TxCurve';
import { bizCatList, bothCats, BUD_VAR_LOCK, wcatIcon, wcatValues, placeTitle, receivedFromName } from '@/lib/config';
import { askHave, budHave, haveStock, stockAs, stockText } from '@/lib/budstock';
import { catCovers, catIcon, catLabel, catTxn, expenseCatValue, FIN_CATS_KEY, hasTwin, PROD_CATS_KEY, prodCatNames, prodIcon, renameCat, renameFinUses, SUB_SEP, syncTwin, topCat } from '@/lib/categories';
import { ComponentType, Fragment, ReactNode, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { VendorCompare } from '../VendorCompare';
import { moneyOut, OUT_ICON, OUT_KINDS, OUT_PAGE, OutKind, OutRow } from '@/lib/moneyout';
import { NavCtx } from '@/lib/navigation';
import { dineOutMeal } from '@/lib/dineOut';
import { useStore } from '@/lib/store';
import { useScope } from '@/lib/scope';
import { useLocalPreference } from '@/lib/useLocalPreference';
import { BIZ_CATS_KEY, bizIds, C, RECUR, DEFAULT_BIZ_CATS, inBiz, inScope as inTopScope, invTypeDetails, INV_TYPE_ICONS, invTypeLabel, INV_TYPES, jobLabel, onSide, Side, sideDefaults, groupOwed, MONTH_NAMES, myShare, tabBiz } from '@/lib/config';
import { guessCategory } from '@/lib/guesscat';
import { syncBackLinks } from '@/lib/backlinks';
import { useBizAreas } from '../useBizAreas';
import { BudgetImport } from '../BudgetImport';
import { BulkBudget } from '../BulkBudget';

import { costPerUse, habBudgetPatch, habitFromBudget } from '@/lib/habbudget';
import { sizeText, netWeightText, cm, DAYS, fmtDate, fromCommas, ld, money, moneyFine, sumOf, today, withCommas, ym, weekDays, weekPos, weekStartOf } from '@/lib/util';
import { ArchivedFold, Bar, Card, ChartMode, ChartModeToggle, useScopedList, Empty, FullView, InfoTip, ListOrAnalytics, Pie, Popup, Stat, Stats, Tabbed, useChartMode, YNToggle } from '../ui';
import { LinkText, AttImg, GroupedCards, RichText, Swatch, chipValues, copyAtt, Crud, findInList, Hint, linkedItems, setChipValues, setFieldValue, setSplitValue } from '../Crud';
import { occursOn, workName } from './planner';
import { withIcon } from '@/lib/chartIcons';
import { bothLim, budPrice, variableLim } from '@/lib/budprice';
import { budgetRoleFields, linkedBudgetRole } from '@/lib/roleBudget';
import { BulkExpense } from '../BulkExpense';
import { BulkIncome } from '../BulkIncome';
import { incomeBulkBankDeltas } from '@/lib/bulkIncome';
import { CategoryPage, financeGroups, openBtn } from '../CategoryPage';
import { FixedAssets } from '../FixedAssets';
import { CardLinks, SortedToggle } from '../CardLinks';
import { depreciation, isAsset } from '@/lib/assets';
import { fromBudget as fromBudgetPlace } from '@/lib/placeitems';

export { bothLim, variableLim } from '@/lib/budprice';

/* ---------- Earning goal: a monthly target broken down per week, day and working hour (hours from the Ideal Schedule) ---------- */

// Ideal Schedule activities in a work category count as working time
const isWork = (x: any) => /work|job|office|business|freelanc|client/i.test(String(x.cat || ''));
const spanOf = (from?: string, to?: string) => {
  if (!from || !to) return 0;
  const [h1, m1] = from.split(':').map(Number), [h2, m2] = to.split(':').map(Number);
  const d = h2 * 60 + m2 - (h1 * 60 + m1);
  return d < 0 ? d + 1440 : d;
};

// the two goals, each its own monthly amount: what you aim for, and the least you need
const GOALS: [string, string, string][] = [['earnGoal', '🎯 Ideal goal', 'I want to earn per month'], ['earnMin', '🛟 Minimum goal', 'I need to earn at least, per month']];

/** 🏷️ A budget item's brands from its versions: minimum, current and ideal (each one or several), each once. */
export const budgetBrands = (r: any): string[] => [...new Set(([] as any[]).concat(r?.minBrand ?? [], r?.curBrand ?? [], r?.idealBrand ?? []).map((x) => String(x ?? '').trim()).filter(Boolean))];

export function EarningGoal() {
  const [tab, setTab] = useState(0);
  // 💼 Work mode adds a sales forecast for a subscription business
  const work = useScope() === 'work';
  const earningsTab = GOALS.length;
  const analyticsTab = GOALS.length + 1;
  const earnings = tab === earningsTab;
  const analytics = tab === analyticsTab;
  return (
    <>
      <div className="sub">
        {GOALS.map(([, l], i) => <button key={l} className={tab === i ? 'on' : ''} onClick={() => setTab(i)}>{l}</button>)}
        <button className={earnings ? 'on' : ''} onClick={() => setTab(earningsTab)}>💰 Earnings</button>
        <button className={analytics ? 'on' : ''} onClick={() => setTab(analyticsTab)}>📊 Analytics</button>
      </div>
      {analytics ? <EarningsAnalytics /> : earnings ? <EarningsTab /> : <GoalBreakdown key={tab} goalKey={GOALS[Math.min(tab, GOALS.length - 1)][0]} title={GOALS[Math.min(tab, GOALS.length - 1)][1]} ask={GOALS[Math.min(tab, GOALS.length - 1)][2]} />}
    </>
  );
}

function EarningsTab() {
  const { list: all } = useStore();
  const scope = useScope();
  const side: Side = scope === 'all' ? '*' : scope;
  return (
    <Crud key={side} k="inc" filter={(r: any) => onSide(r, side) && r.type === 'Earning'} defaults={{ ...sideDefaults(side), type: 'Earning' }} formHide={['type']} empty="No earnings yet." addLabel="Add" editable confirmDelete="money in" sortFields={['pay', 'con']} />
  );
}

export function EarningsAnalytics() {
  const scope = useScope();
  const side: Side = scope === 'all' ? '*' : scope;
  const list = useScopedList();
  const { list: every, S } = useStore();
  const transfers = scope !== 'work' ? workIncomeRows(every, S.me?.name) : [];
  const all = [...list('inc').filter((r: any) => String(r.type || '').startsWith('Earning')), ...transfers];
  const [chart, setChart] = useChartMode('earnings', 'pie');
  const [p, setP] = useState('month');
  const [from, to] = periodRange(p);
  const inRange = (r: any) => (!from || r.date >= from) && (!to || r.date <= to);
  const rows = all.filter(inRange);
  const total = sumOf(rows, 'amt');
  const out = sumOf(list('exp').filter(inRange), 'amt');
  const refunds = sumOf(list('rfd').filter(inRange), 'amt');
  const biggest = rows.reduce((a: any, r: any) => (!a || +r.amt > +a.amt ? r : a), null);
  const typeOf = (r: any) => String(r.type || 'Not set');
  const bankLabel = (r: any) => {
    if (r.pay === 'Cash') return '💵 Cash';
    const b = r.bank && every('bank').find((x: any) => String(x.id) === String(r.bank));
    return b ? `🏦 ${b.bank || 'Bank'}${b.acc ? ' ••' + String(b.acc).slice(-4) : ''}` : '❔ No account set';
  };
  const payLabel = (pp: string) => (pp ? `${PAY_ICONS[pp] || '💳'} ${pp}` : '❔ Not set');
  return (
    <>
      <TxCurve rows={all} what="Earnings" />
      <div className="an-bar" style={{ flexWrap: 'wrap', gap: 8 }}>
        <div className="sub" role="group" aria-label="Period" style={{ margin: 0 }}>
          {PERIODS.map(([k, l]) => <button key={k} className={p === k ? 'on' : ''} onClick={() => setP(k)}>{l}</button>)}
        </div>
        <span style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <span className="mu" style={{ fontSize: 13 }}>Show charts as</span>
          <ChartModeToggle mode={chart} setMode={setChart} />
        </span>
      </div>
      <Stats>
        <Stat l="💰 Earnings" v={money(total)} c="var(--ac)" s={`${rows.length} entr${rows.length === 1 ? 'y' : 'ies'}`} />
        <Stat l="💸 Money out" v={money(out)} c="var(--rd)" s="expenses in the same period" />
        <Stat l="↩️ Refunds given" v={money(refunds)} s="in the same period" />
        <Stat l={total - out - refunds < 0 ? '⚠️ Shortfall' : '🐖 Left over'} v={money(Math.abs(total - out - refunds))} c={total - out - refunds < 0 ? 'var(--rd)' : undefined} s={total ? `${Math.round(((total - out - refunds) / total) * 100)}% of earnings` : undefined} />
        <Stat l="🏆 Biggest" v={biggest ? money(biggest.amt) : '—'} s={biggest ? `${typeOf(biggest)} · ${fmtDate(biggest.date)}` : undefined} />
      </Stats>
      <div className="an-grid">
        <Breakdown mode={chart} title="🧩 By type" rows={groupSum(rows, (r) => topCat(typeOf(r)))} total={total} />
        <Breakdown mode={chart} title="🏦 By bank account" rows={groupSum(rows, (r) => bankLabel(r))} total={total} />
        <Breakdown mode={chart} title="👤 By received from" rows={groupSum(rows, (r) => r.receivedFrom || receivedFromName(every, r.con) || 'No one set')} total={total} />
        <Breakdown mode={chart} title="💳 By payment method" rows={groupSum(rows, (r) => payLabel(r.pay))} total={total} />
      </div>
    </>
  );
}

/** An amount box that adds commas as you type, keeping the cursor after the same digit. */
function AmountInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      value={value}
      placeholder={placeholder}
      onChange={(e) => {
        const el = e.target;
        const caret = el.selectionStart ?? el.value.length;
        const before = el.value.slice(0, caret).replace(/[^\d.]/g, '').length; // digits (and the point) left of the cursor
        const next = withCommas(el.value);
        onChange(next);
        requestAnimationFrame(() => {
          let i = 0, seen = 0;
          while (i < next.length && seen < before) { if (/[\d.]/.test(next[i])) seen++; i++; }
          el.setSelectionRange(i, i);
        });
      }}
    />
  );
}

function GoalBreakdown({ goalKey, title, ask }: { goalKey: string; title: string; ask: string }) {
  const { S, setKey, list } = useStore();
  const [view, setViewState] = useState<'gallery' | 'table' | 'list'>('gallery');
  useEffect(() => { try { const v = localStorage.getItem('lifemgr-view-earnings') as any; if (v === 'gallery' || v === 'table' || v === 'list') setViewState(v); } catch {} }, []);
  const setView = (v: 'gallery' | 'table' | 'list') => { setViewState(v); try { localStorage.setItem('lifemgr-view-earnings', v); } catch {} };
  const goal = +S[goalKey] || 0;
  const [draft, setDraft] = useState(goal ? withCommas(String(goal)) : '');
  const t = today(), y = +t.slice(0, 4), mo = +t.slice(5, 7) - 1;
  const days = new Date(y, mo + 1, 0).getDate();
  const monthName = new Date(y, mo, 1).toLocaleDateString('en-IN', { month: 'long' });
  // working minutes this month: every Ideal Schedule work activity on each day it falls on
  const work = list('schi').filter(isWork);
  let mins = 0;
  for (let d = 1; d <= days; d++) {
    const iso = ld(new Date(y, mo, d, 12));
    work.forEach((x: any) => { if (occursOn(x, iso)) mins += spanOf(x.from, x.to); });
  }
  const hours = mins / 60;
  // working hours from the 1st up to today, for the actual hourly rate so far
  let minsSoFar = 0;
  for (let d = 1; d <= +t.slice(8); d++) {
    const iso = ld(new Date(y, mo, d, 12));
    work.forEach((x: any) => { if (occursOn(x, iso)) minsSoFar += spanOf(x.from, x.to); });
  }
  // what you actually earned: Money In entries of type "Earning", less refunds given (Money Out), per period
  const earn = list('inc').filter((r: any) => r.type === 'Earning'), refunds = list('rfd');
  const sumIf = (fn: (d: string) => boolean) => sumOf(earn, 'amt', (r) => !!r.date && fn(r.date)) - sumOf(refunds, 'amt', (r) => !!r.date && fn(r.date));
  const q = Math.floor(mo / 3), monday = weekStartOf(t);
  const earned = sumIf((d) => ym(d) === cm());
  const rateSoFar = minsSoFar ? earned / (minsSoFar / 60) : null;
  // [icon, label, target, how the target is worked out, earned (or rate) so far, what that is]
  const rows: [string, string, number | null, string, number | null, string][] = [
    ['📆', 'Per year', goal * 12, 'Month × 12', sumIf((d) => d.startsWith(String(y))), `earned in ${y}`],
    ['🗂️', 'Per quarter', goal * 3, 'Month × 3', sumIf((d) => d.startsWith(String(y)) && Math.floor((+d.slice(5, 7) - 1) / 3) === q), `earned in Q${q + 1}`],
    ['📅', 'Per month', goal, 'Your target (reference)', earned, `earned in ${monthName}`],
    ['🗓️', 'Per week', goal / 4, 'Month ÷ 4', sumIf((d) => d >= monday && d <= t), 'earned this week'],
    ['☀️', 'Per day', goal / days, `Month ÷ ${days} days in ${monthName}`, sumIf((d) => d === t), 'earned today'],
    ['⏱️', 'Per hour', hours ? goal / hours : null, hours ? `Month ÷ ${Math.round(hours * 10) / 10} working hours in ${monthName} (Ideal Schedule)` : 'Add work activities to your Ideal Schedule', rateSoFar, `an hour so far in ${monthName}`],
    ['⏲️', 'Per minute', hours ? goal / hours / 60 : null, hours ? 'Hour ÷ 60 (working minutes)' : 'Needs working hours, as above', rateSoFar === null ? null : rateSoFar / 60, `a minute so far in ${monthName}`],
    ['⚡', 'Per second', hours ? goal / hours / 3600 : null, hours ? 'Minute ÷ 60 (working seconds)' : 'Needs working hours, as above', rateSoFar === null ? null : rateSoFar / 3600, `a second so far in ${monthName}`],
  ];
  // whole rupees for big amounts, paise for small ones, and a little more precision below ₹1 (per-second rates)
  const fm = (v: number) => (v < 1 ? moneyFine(v, 3) : v < 100 ? moneyFine(v) : money(Math.round(v)));
  return (
    <>
      <Card title={`${title} · per month`}>
        <form className="eg-set" onSubmit={(e) => { e.preventDefault(); setKey(goalKey, fromCommas(draft)); }}>
          <label>💰 {ask}<AmountInput value={draft} onChange={setDraft} placeholder={`e.g. ${withCommas('50000')}`} /></label>
          <button className="btn">Save</button>
        </form>
      </Card>
      {goal ? (
        <>
          <div className="vtog" role="group" aria-label="Earnings view" style={{ margin: '0 0 8px' }}>
            {(['gallery', 'table', 'list'] as const).map((vv) => (
              <button key={vv} type="button" className={view === vv ? 'on' : ''} aria-pressed={view === vv} onClick={() => setView(vv)}>{vv === 'gallery' ? '▦ Gallery' : vv === 'table' ? '☰ Table' : '¶ List'}</button>
            ))}
          </div>
          {view === 'gallery' ? (
            <div className="eg-grid">
              {rows.map(([i, l, v, how, got, gotL]) => {
                const diff = v !== null && got !== null ? got - v : null;
                return (
                  <div key={l} className="card eg">
                    <small>{i} {l}</small>
                    <b>{v === null ? '—' : fm(v)}</b>
                    <span className="mu">{how}</span>
                    {diff !== null ? (
                      <div className="eg-vs">
                        <span>{fm(got!)} {gotL}</span>
                        <span className={diff >= 0 ? 'eg-up' : 'eg-down'}>{diff >= 0 ? `✓ You're ${fm(diff)} higher` : `You're short of ${fm(-diff)}`}</span>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : view === 'table' ? (
            <div className="tw"><table>
              <thead><tr><th></th><th>Period</th><th>Target</th><th>How</th><th>Earned so far</th></tr></thead>
              <tbody>{rows.map(([i, l, v, how, got, gotL]) => (
                <tr key={l}>
                  <td>{i}</td><td>{l}</td><td>{v === null ? '—' : fm(v)}</td><td className="mu">{how}</td><td>{got === null ? '—' : `${fm(got)} ${gotL}`}</td>
                </tr>
              ))}</tbody>
            </table></div>
          ) : (
            <ul className="eg-list">{rows.map(([i, l, v, how, got, gotL]) => (
              <li key={l} className="row"><span>{i} {l}</span><b>{v === null ? '—' : fm(v)}</b><small className="mu">{how}</small><span>{got === null ? '' : `${fm(got!)} ${gotL}`}</span></li>
            ))}</ul>
          )}
          <Card title={`📈 ${monthName} so far`}>
            <div className="row"><span>Earned (Money In marked “Earning”)</span><b>{money(earned)} of {money(goal)}</b></div>
            <Bar pct={(earned / goal) * 100} />
            <small className="mu">{earned >= goal ? '🎉 Goal reached this month' : `${money(goal - earned)} to go · about ${money(Math.ceil((goal - earned) / Math.max(1, days - +t.slice(8) + 1)))} a day for the rest of ${monthName}`}</small>
          </Card>
        </>
      ) : (
        <Empty>Set a monthly amount above to see it per year, quarter, week, day and working hour.</Empty>
      )}
    </>
  );
}

const OVERVIEW_PERIODS: [string, string][] = [['today', 'Today'], ['yday', 'Yesterday'], ['week', 'This week'], ['month', 'This month'], ['year', 'This year'], ['last', 'Last month']];

type FinanceDetail = { label: string; date?: string; note?: string; amount: number };
type FinanceSection = { title: string; rows: FinanceDetail[] };
type FinanceCard = {
  label: string;
  amount: number;
  color?: string;
  subtitle?: string;
  period?: boolean;
  details: () => FinanceSection[];
};

function cashActivity(list: (key: string) => any[]) {
  const isCash = (row: any) => row.pay === 'Cash';
  const income = list('inc').filter(isCash);
  const expenses = list('exp').filter(isCash);
  const refunds = list('rfd').filter(isCash);
  const transfers = list('xfer').filter((row) => transferCash([row]) !== 0);
  const adjustments = list('cashAdjustments');
  const balance = sumOf(income, 'amt') - sumOf(expenses, 'amt') - sumOf(refunds, 'amt') + transferCash(transfers) + sumOf(adjustments, 'amt');
  const saved = sumOf(list('sav'), 'saved', (row) => row.bank === CASH);
  return { income, expenses, refunds, transfers, adjustments, balance, saved };
}

export function CashPage() {
  const { list: all, add, readOnly } = useStore();
  const [balanceInput, setBalanceInput] = useState<string | null>(null);
  const scope = useScope();
  const side: Side = scope === 'all' ? '*' : scope;
  const { income, expenses, refunds, transfers, adjustments, balance, saved } = cashActivity((key) => all(key).filter((row) => onSide(row, side)));
  const newBalance = Number(balanceInput);
  const validBalance = balanceInput !== null && balanceInput.trim() !== '' && Number.isFinite(newBalance)
    && newBalance >= 0 && Number.isSafeInteger(Math.round(newBalance * 100));
  const transactions = [
    ...adjustments.map((row) => ({ key: `adjustment:${row.id}`, date: row.date, type: 'Balance adjustment', detail: '', amount: +row.amt || 0 })),
    ...income.map((row) => ({ key: `inc:${row.id}`, date: row.date, type: 'Money in', detail: row.notes || receivedFromName(all, row.con) || row.type, amount: +row.amt || 0 })),
    ...expenses.map((row) => ({ key: `exp:${row.id}`, date: row.date, type: 'Expense', detail: row.desc || row.merch || row.cat, amount: -(+row.amt || 0) })),
    ...refunds.map((row) => ({ key: `rfd:${row.id}`, date: row.date, type: 'Refund given', detail: row.notes || receivedFromName(all, row.con), amount: -(+row.amt || 0) })),
    ...transfers.map((row) => {
      const amount = transferCash([row]);
      return { key: `xfer:${row.id}`, date: row.date, type: amount > 0 ? 'Cash withdrawal' : 'Cash deposit', detail: row.notes, amount };
    }),
  ].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const cashIn = transactions.reduce((sum, row) => sum + Math.max(0, row.amount), 0);
  const cashOut = transactions.reduce((sum, row) => sum + Math.max(0, -row.amount), 0);
  return <>
    <Stats>
      <Stat l="💵 Cash in hand" v={moneyFine(balance)} c={balance < 0 ? 'var(--rd)' : undefined} />
      <Stat l="Cash in" v={moneyFine(cashIn)} />
      <Stat l="Cash out" v={moneyFine(cashOut)} />
      <Stat l="Cash set aside as savings" v={moneyFine(saved)} s="Included in cash in hand" />
    </Stats>
    {!readOnly && <button type="button" className="fclear" onClick={() => setBalanceInput(balance.toFixed(2))}>Change cash balance</button>}
    {!readOnly && balanceInput !== null && <Popup title="Change cash balance" onClose={() => setBalanceInput(null)}>
      <form onSubmit={(event) => {
        event.preventDefault();
        if (!validBalance) return;
        const amount = (Math.round(newBalance * 100) - Math.round(balance * 100)) / 100;
        if (amount !== 0) add('cashAdjustments', {
          id: crypto.randomUUID(), date: today(), amt: amount, ...sideDefaults(side),
        });
        setBalanceInput(null);
      }}>
        <label>Cash in hand <input type="number" min="0" step="0.01" required value={balanceInput}
          onChange={(event) => setBalanceInput(event.target.value)} /></label>
        <button type="submit" className="btn" disabled={!validBalance}>Save balance</button>
      </form>
    </Popup>}
    <Card title="Cash activity">
      {transactions.length ? <div className="tw">
        <table>
          <thead><tr><th scope="col">Date</th><th scope="col">Type</th><th scope="col">Details</th><th scope="col">Cash in</th><th scope="col">Cash out</th></tr></thead>
          <tbody>{transactions.map((row) => <tr key={row.key}>
            <td>{row.date ? fmtDate(row.date) : '—'}</td>
            <td>{row.type}</td>
            <td>{row.detail || '—'}</td>
            <td>{row.amount > 0 ? moneyFine(row.amount) : ''}</td>
            <td>{row.amount < 0 ? moneyFine(-row.amount) : ''}</td>
          </tr>)}</tbody>
        </table>
      </div> : <Empty>No cash transactions recorded.</Empty>}
    </Card>
  </>;
}

export function FinOverview() {
  const { list: all } = useStore();
  const scope = useScope();
  const side: Side = scope === 'all' ? '*' : scope;
  const list = (k: string): any[] => all(k).filter((r: any) => onSide(r, side));
  const [per, setPer] = useState('month');
  const [selected, setSelected] = useState<string | null>(null);
  const [from, to] = periodRange(per), perLabel = OVERVIEW_PERIODS.find(([k]) => k === per)![1].toLowerCase();
  const inPer = (r: any) => String(r.date || '') >= from && String(r.date || '') <= to;
  const income = list('inc'), expenses = list('exp'), refundRows = list('rfd');
  const periodIncome = income.filter(inPer), periodExpenses = expenses.filter(inPer), periodRefunds = refundRows.filter(inPer);
  const earned = periodIncome.filter((r) => r.type === 'Earning');
  const inc = sumOf(periodIncome, 'amt'), exp = sumOf(periodExpenses, 'amt'), refunds = sumOf(periodRefunds, 'amt');
  const earnings = sumOf(earned, 'amt') - refunds;
  const saved = inc - exp - refunds;
  const investments = list('inv'), accounts = list('bank'), debts = list('debt');
  const owedRows = debts.filter((r) => !r.direction || r.direction === 'Owed');
  const lentRows = debts.filter((r) => r.direction === 'Lent');
  const assets = sumOf(investments, 'val'), bank = sumOf(accounts, 'bal');
  const owed = sumOf(owedRows, 'bal'), lent = sumOf(lentRows, 'bal');
  const { income: cashIncome, expenses: cashExpenses, refunds: cashRefunds, transfers: cashTransfers, adjustments: cashAdjustments, balance: cash, saved: cashSaved } = cashActivity(list);
  const netWorth = assets + bank + Math.max(0, cash) + lent - owed;

  const summary = (...items: [string, number][]): FinanceSection => ({
    title: 'Breakdown', rows: items.map(([label, amount]) => ({ label, amount })),
  });
  const transactions = (title: string, rows: any[], describe: (row: any) => string, sign = 1): FinanceSection => ({
    title, rows: rows.map((r) => ({ label: describe(r), date: r.date, amount: sign * (+r.amt || 0) })),
  });
  const incomeDetails = (rows: any[], title = 'Money in') => transactions(title, rows, (r) => r.notes || receivedFromName(all, r.con) || r.type || 'Money in');
  const expenseDetails = (rows: any[], sign = 1) => transactions('Expenses', rows, (r) => r.desc || r.merch || r.cat || 'Expense', sign);
  const refundDetails = (rows: any[]) => transactions('Refunds given', rows, (r) => r.notes || receivedFromName(all, r.con) || 'Refund', -1);
  const debtDetails = (title: string, rows: any[], sign = 1): FinanceSection => ({
    title, rows: rows.map((r) => ({ label: r.name || debtName(r, all('con')), date: r.date, note: r.due ? `Due ${fmtDate(r.due)}` : undefined, amount: sign * (+r.bal || 0) })),
  });

  const cards: Record<string, FinanceCard> = {
    income: { label: `💰 Money In (${perLabel})`, amount: inc, color: 'var(--ac)', period: true, details: () => [incomeDetails(periodIncome)] },
    earnings: { label: `📈 Earnings (${perLabel})`, amount: earnings, color: 'var(--ac)', subtitle: refunds ? `after ${money(refunds)} refunded` : undefined, period: true,
      details: () => [incomeDetails(earned, 'Earnings received'), refundDetails(periodRefunds)] },
    expenses: { label: `💸 Expenses (${perLabel})`, amount: exp, color: 'var(--rd)', period: true, details: () => [expenseDetails(periodExpenses)] },
    savings: { label: (saved < 0 ? '⚠️' : '🐖') + ' Savings', amount: saved, color: saved < 0 ? 'var(--rd)' : undefined, period: true,
      details: () => [summary(['Money in', inc], ['Expenses', -exp], ['Refunds given', -refunds]), incomeDetails(periodIncome), expenseDetails(periodExpenses, -1), refundDetails(periodRefunds)] },
    worth: { label: '🏛️ Net worth', amount: netWorth,
      details: () => [summary(['Investments', assets], ['Bank balance', bank], ['Cash counted toward net worth', Math.max(0, cash)], ['Lent to others', lent], ['Owed to others', -owed])] },
    bank: { label: '🏦 Bank balance', amount: bank, details: () => [{
      title: 'Accounts', rows: accounts.map((r) => ({ label: `${r.bank || 'Bank'}${r.acc ? ' ••' + String(r.acc).slice(-4) : ''}`, note: r.atype, amount: +r.bal || 0 })),
    }] },
    cash: { label: '💵 Cash in hand', amount: cash, color: cash < 0 ? 'var(--rd)' : undefined,
      subtitle: cashSaved ? `${money(cashSaved)} of it set aside as savings` : cashAdjustments.length ? 'Includes balance adjustments' : cash < 0 ? 'more paid in cash than received' : 'cash received − cash spent',
      details: () => [incomeDetails(cashIncome, 'Cash received'), expenseDetails(cashExpenses, -1), refundDetails(cashRefunds), {
        title: 'Cash transfers', rows: cashTransfers.map((r) => ({ label: r.notes || (r.to === CASH ? 'Cash withdrawal' : 'Cash deposit'), date: r.date, amount: transferCash([r]) })),
      }, ...(cashAdjustments.length ? [transactions('Balance adjustments', cashAdjustments, () => 'Balance adjustment')] : [])] },
    investments: { label: '💹 Investments', amount: assets, details: () => [{
      title: 'Current values', rows: investments.map((r) => {
        const extra = invTypeDetails(r).slice(0, 3).join(' · ');
        return { label: r.name || 'Investment', note: [invTypeLabel(r.type), extra].filter(Boolean).join(' · '), amount: +r.val || 0 };
      }),
    }] },
    owed: { label: '💳 Owed to others', amount: owed, color: owed ? 'var(--rd)' : undefined, details: () => [debtDetails('Outstanding debts', owedRows)] },
    lent: { label: '🤝 Lent to others', amount: lent, details: () => [debtDetails('Amounts owed to you', lentRows)] },
    debt: { label: '⚖️ Net debt', amount: owed - lent, color: owed > lent ? 'var(--rd)' : undefined, subtitle: 'owed minus lent',
      details: () => [summary(['Owed to others', owed], ['Lent to others', -lent]), debtDetails('Outstanding debts', owedRows), debtDetails('Amounts owed to you', lentRows, -1)] },
  };
  const stat = (key: string) => {
    const card = cards[key];
    return <Stat l={card.label} v={money(card.amount)} c={card.color} s={card.subtitle} onClick={() => setSelected(key)} />;
  };
  const opened = selected ? cards[selected] : null;
  const sections = opened?.details().filter((section) => section.rows.length) || [];
  return (
    <>
      <div className="sub" role="group" aria-label="Period">
        {OVERVIEW_PERIODS.map(([k, l]) => <button key={k} className={per === k ? 'on' : ''} onClick={() => setPer(k)}>{l}</button>)}
      </div>
      <Stats>
        {stat('income')}{stat('earnings')}{stat('expenses')}{stat('savings')}{scope !== 'work' ? stat('worth') : null}
      </Stats>
      <Stats>{stat('bank')}{stat('cash')}{stat('investments')}{stat('owed')}</Stats>
      <Stats>{stat('lent')}{stat('debt')}</Stats>
      {opened ? <Popup title={opened.label} onClose={() => setSelected(null)}>
        <Stat l="Total" v={money(opened.amount)} c={opened.color} s={opened.period ? (from === to ? fmtDate(from) : `${fmtDate(from)} – ${fmtDate(to)}`) : opened.subtitle} />
        {sections.length ? sections.map(({ title, rows }) => <section key={title}>
          <h3>{title}</h3>
          <div className="tw"><table aria-label={title}>
            <thead><tr><th scope="col">Details</th><th scope="col">Amount</th></tr></thead>
            <tbody>{rows.map((row, i) => <tr key={i}>
              <td>{row.label}{row.date || row.note ? <div className="mu">{[row.date ? fmtDate(row.date) : '', row.note].filter(Boolean).join(' · ')}</div> : null}</td>
              <td>{moneyFine(row.amount)}</td>
            </tr>)}</tbody>
          </table></div>
        </section>) : <Empty>No entries to show.</Empty>}
      </Popup> : null}
    </>
  );
}

/** The budget an expense counts against: the one picked on the expense, or (for older expenses) the one for its category. */
/** What a budget item comes to in a month: as it is if monthly, weekly × 4, daily × 30, quarterly ÷ 3, yearly ÷ 12, 5-yearly ÷ 60. A one-time cost isn't monthly, so it's 0. */
/** "1000 g", or just "g" with no amount. */
export const unitText = (n: any, unit: any) => (+n ? `${+n} ${unit}` : String(unit));
export const monthlyCost = (b: any, expenses?: any[]) => {
  const payType = budgetPayType(b);
  if (payType === 'Free') return 0;
  const per: Record<string, number> = { Daily: 30, Weekly: 4, Monthly: 1, Quarterly: 1 / 3, Yearly: 1 / 12, 'Every 5 years': 1 / 60 };
  if (payType === 'EMI') {
    if (expenses) {
      const emi = budgetEmi(b, expenses);
      if (emi && emi.left === 0) return 0;
    }
    const perEmi = budgetEmiAmount(b);
    if (!perEmi) return 0;
    const rate = b?.rec && b.rec !== 'One-time' ? (per[b.rec] ?? 1) : 1;
    return perEmi * rate;
  }
  return (+b.lim || 0) * (per[b.rec || 'Monthly'] ?? 0);
};
/** What follows a budget item's name, and its expenses': " (Steel) (Black)". */
/** What it's bought in: "1 kg", or for one related to both, "👤 1 kg · 💼 5 kg" when work's differs. */
export const buyUnitText = (b: any) => {
  if (!b?.buyUnit) return '';
  const own = unitText(b.buyQty, b.buyUnit);
  return b.share === 'Both' && +b.buyQtyWork && +b.buyQtyWork !== +b.buyQty ? `👤 ${own} · 💼 ${unitText(b.buyQtyWork, b.buyUnit)}` : own;
};
/** lookOf with a 🎨 swatch beside each colour. */
export const Look = ({ b }: { b: any }) => {
  if (!b) return null;
  const mat = [].concat(b.material || []).join(', '), cols: string[] = [].concat(b.color || []), unit = buyUnitText(b);
  return <>{mat ? ` (${mat})` : ''}{cols.length ? <> ({cols.map((c, i) => <Fragment key={c}>{i ? ', ' : ''}<Swatch c={c} />{c}</Fragment>)})</> : null}{unit ? ` (${unit})` : ''}</>;
};
export const lookOf = (b: any) => (b ? [[].concat(b.material || []).join(', '), [].concat(b.color || []).join(', '), buyUnitText(b)].filter(Boolean).map((x) => ` (${x})`).join('') : '');
const variationUnitPrice = (variation: any, parent: any, qty: string) => {
  if (parent?.kind === 'Service' || budgetPayType(parent) === 'Free') return '';
  const cur = variation?.cur == null || variation.cur === '' ? parent?.cur : variation.cur;
  return Math.round((+(variation?.[qty]) || 0) * (+cur || 0) * 100) / 100;
};
export const variationBuyPrice = (variation: any, parent: any) => variationUnitPrice(variation, parent, 'buyQty');
export const variationBasePrice = (variation: any, parent: any) => {
  if (parent?.kind === 'Service' || budgetPayType(parent) === 'Free') return '';
  const cur = variation?.cur == null || variation.cur === '' ? parent?.cur : variation.cur;
  const calc = budgetBaseUnitPrice({ ...parent, ...variation, cur });
  if (calc !== null) return calc;
  return Math.round((+(variation?.baseQty) || 0) * (+cur || 0) * 100) / 100;
};
export const preserveBudgetVariationDetails = (before: any) => Object.fromEntries(
  ['color', 'material', 'dimL', 'dimW', 'dimH', 'dimU']
    .filter((name) => before?.[name] !== undefined)
    .map((name) => [name, before[name]]),
);
// ⚡ budget items by id, and the budget for each category, worked out once per budget list (it's a new array after any
// change, so these are always current): looking one up for each of thousands of expenses stays instant
const budIndex = new WeakMap<any[], { byId: Map<string, any>; byCat: Map<string, any> }>();
const indexOf = (buds: any[]) => {
  let ix = budIndex.get(buds);
  if (!ix) { ix = { byId: new Map(buds.map((b) => [String(b.id), b])), byCat: new Map() }; budIndex.set(buds, ix); }
  return ix;
};
export const budgetOf = (r: any, buds: any[]) => {
  const ix = indexOf(buds);
  if (r.bud !== undefined) return ix.byId.get(String(r.bud));
  const k = String(r.cat ?? '');
  if (!ix.byCat.has(k)) ix.byCat.set(k, catBudget(r.cat, buds));
  return ix.byCat.get(k);
};

const budgetNamed = (name: string, budgets: any[]) => {
  const key = name.trim().toLowerCase();
  return key ? budgets.find((b) => String(b.name || '').trim().toLowerCase() === key) : undefined;
};

/** Need or want: what the expense says, else what its budget says. */
export const needOrWant = (r: any, buds: any[]): string => r.nw || budgetOf(r, buds)?.nw || '';

/** The best budget for a category: one set for that exact (sub-)category, else one for its main category. */
export const catBudget = (cat: string, buds: any[]) => buds.find((b) => b.cat === cat || b.catWork === cat) || buds.find((b) => catCovers(b.cat, cat) || (!!b.catWork && catCovers(b.catWork, cat)));

/** Start date (inclusive) and label of a budget's current period. One-time budgets count everything. */
export function budgetPeriod(b: any): [string, string] {
  const t = new Date(today() + 'T12:00'), y = t.getFullYear(), mo = t.getMonth();
  switch (b.rec || 'Monthly') {
    case 'One-time': return ['', 'in total'];
    case 'Daily': return [today(), 'today'];
    case 'Weekly': return [ld(new Date(y, mo, t.getDate() - weekPos(t))), 'this week'];
    case 'Quarterly': return [ld(new Date(y, mo - (mo % 3), 1)), 'this quarter'];
    case 'Yearly': return [`${y}-01-01`, 'this year'];
    case 'Every 5 years': {
      // 5-year blocks counted from the day the budget was created
      const s = new Date((b.created || today()).slice(0, 10) + 'T12:00');
      while (new Date(s.getFullYear() + 5, s.getMonth(), s.getDate()) <= t) s.setFullYear(s.getFullYear() + 5);
      return [ld(s), 'this 5-year period'];
    }
    default: return [cm() + '-01', 'this month'];
  }
}

/**
 * 👪 A budget item's family: itself, its 🎨 variations and its child items (Car washing, Dashcam → Car), and theirs,
 * all the way down. Its ids, the item's first.
 */
export const budFamily = (b: any, buds: any[]): string[] => {
  const out = [String(b.id)];
  for (let i = 0; i < out.length; i++) buds.forEach((x) => { const id = String(x.id); if (!out.includes(id) && (String(x.varOf || '') === out[i] || String(x.relOf || '') === out[i])) out.push(id); });
  return out;
};
/** All ever spent on a budget item with its variations and child items, and on each child. */
export const familySpent = (b: any, exps: any[], buds: any[]) => {
  const ids = budFamily(b, buds);
  const by = new Map<string, number>();
  exps.forEach((r) => { const id = String(budgetOf(r, buds)?.id ?? ''); if (ids.includes(id)) by.set(id, (by.get(id) || 0) + (+r.amt || 0)); });
  // what's spent on each child item, its own variations and children included
  const related = buds.filter((x) => String(x.relOf || '') === String(b.id)).map((x) => ({ b: x, s: budFamily(x, buds).reduce((a, id) => a + (by.get(id) || 0), 0) }));
  return { total: [...by.values()].reduce((a, v) => a + v, 0), own: budFamily({ id: b.id }, buds.filter((x) => !x.relOf || String(x.id) === String(b.id))).reduce((a, id) => a + (by.get(id) || 0), 0), related };
};

/** What has been spent against a budget in its current period. */
export const budgetSpent = (b: any, exps: any[], buds: any[]) => {
  const [from] = budgetPeriod(b);
  return exps.filter((r) => r.date >= from && budgetOf(r, buds)?.id === b.id).reduce((a, r) => a + (+r.amt || 0), 0);
};

/** Transactions belonging to an item, including its variations and child items. */
export function budgetTransactions(b: any, expenses: any[], budgets: any[]) {
  const ids = new Set(budFamily(b, budgets));
  return expenses.filter((r) => ids.has(String(budgetOf(r, budgets)?.id ?? '')))
    .sort((a, z) => String(z.date || '').localeCompare(String(a.date || '')) || String(z.time || '').localeCompare(String(a.time || '')) || String(z.id).localeCompare(String(a.id)));
}

function BudgetPriceCurve({ history, unit }: { history: any; unit?: string }) {
  const points = (Array.isArray(history) ? history : [])
    .map((point: any) => ({ date: String(point?.date || ''), value: point?.value === null ? null : Number(point?.value) }))
    .filter((point: any) => Number.isFinite(Date.parse(point.date)) && (point.value === null || Number.isFinite(point.value)))
    .sort((a: any, b: any) => a.date.localeCompare(b.date));
  if (!points.length) return (
    <div className="card txcv">
      <h3>📈 Current price history</h3>
      <p className="mu">Price changes will appear here as you update this item’s Current price.</p>
    </div>
  );

  const W = 720, H = 250, PAD = { t: 20, r: 18, b: 38, l: 82 };
  const innerW = W - PAD.l - PAD.r, innerH = H - PAD.t - PAD.b;
  const scale = ticks(Math.max(0, ...points.map((point: any) => point.value ?? 0)));
  const top = scale[scale.length - 1] || 1;
  const times = points.map((point: any) => Date.parse(point.date));
  const start = times[0], end = times[times.length - 1];
  const xAt = (i: number) => PAD.l + (points.length < 2 || end <= start ? i / Math.max(1, points.length - 1) : (times[i] - start) / (end - start)) * innerW;
  const yAt = (value: number | null) => PAD.t + innerH - ((value ?? 0) / top) * innerH;
  const coords = points.map((point: any, i: number): [number, number] => [xAt(i), yAt(point.value)]);
  const labels = new Set([0, points.length - 1]);
  if (points.length <= 5) points.forEach((_: any, i: number) => labels.add(i));
  else for (let i = 1; i < 4; i++) labels.add(Math.round((i * (points.length - 1)) / 4));
  const label = (point: any) => point.value === null ? 'Price cleared' : money(point.value);
  const unitLabel = unit ? ` per ${unit}` : ' per unit';
  const description = points.map((point: any) => `${fmtDate(point.date)} ${label(point)}`).join(', ');

  return (
    <div className="card txcv">
      <div className="cv-h"><h3 style={{ margin: 0 }}>📈 Current price history</h3></div>
      <p className="mu" style={{ fontSize: 13 }}>Recorded Current price{unitLabel} at each update. Older prices aren’t available for items created before tracking began.</p>
      <div className="cv-plot">
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label={`Current price history${unitLabel}: ${description}`}>
          {scale.map((value) => <g key={value}>
            <line x1={PAD.l} x2={W - PAD.r} y1={yAt(value)} y2={yAt(value)} className="cv-grid" />
            <text x={PAD.l - 8} y={yAt(value) + 4} textAnchor="end" className="cv-ax">{money(value)}</text>
          </g>)}
          {[...labels].sort((a, b) => a - b).map((i) => <text key={i} x={coords[i][0]} y={H - 8} textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'} className="cv-ax">{fmtDate(points[i].date)}</text>)}
          <path d={curvePath(coords)} className="cv-line" />
          {coords.map(([x, y], i) => <circle key={`${points[i].date}-${i}`} cx={x} cy={y} r={4} className="cv-dot"><title>{fmtDate(points[i].date)} · {label(points[i])}</title></circle>)}
        </svg>
      </div>
      <div className="tw"><table aria-label="Current price updates">
        <thead><tr><th scope="col">Updated</th><th scope="col">Current price{unitLabel}</th></tr></thead>
        <tbody>{points.slice().reverse().map((point: any, i: number) => <tr key={`${point.date}-${i}`}><td>{fmtDate(point.date)}</td><td>{label(point)}</td></tr>)}</tbody>
      </table></div>
    </div>
  );
}

const previouslyBoughtBadge = <span className="tag budget-previously-bought">✓ Previously bought</span>;

export function BudgetItemPage({ b, onClose, onEdit }: { b: any; onClose: () => void; onEdit?: () => void }) {
  const { list } = useStore();
  const nav = useContext(NavCtx);
  const activity = b.activityKey && b.activitySync !== false ? activityNamed(actLists(list), b.activityKey) : undefined;
  const budgets = list('bud');
  const all = budgetTransactions(b, list('exp'), budgets);
  const [period, setPeriod] = useState('all');
  const [query, setQuery] = useState('');
  const [from, label] = budgetPeriod(b);
  const current = all.filter((r) => (!from || r.date >= from) && r.date <= today());
  const sum = (rows: any[]) => rows.reduce((total, r) => total + (+r.amt || 0), 0);
  const own = all.filter((r) => String(budgetOf(r, budgets)?.id) === String(b.id));
  const currentOwn = current.filter((r) => String(budgetOf(r, budgets)?.id) === String(b.id));
  const shown = (period === 'current' ? current : all).filter((r) =>
    [r.desc, r.merch, r.brand, r.notes, r.pay, r.date, budgetOf(r, budgets)?.name].some((v) => String(v || '').toLowerCase().includes(query.trim().toLowerCase())));
  const payType = budgetPayType(b);
  const emi = budgetEmi(b, list('exp'));
  const upText = budgetUnitPriceText(b);
  const baseUnitPriceVal = budgetBaseUnitPrice(b);
  const limit = payType === 'Free' ? 0 : (+b.lim || budgetEmiTotalAmount(b));
  const debts = list('debt').filter((debt) => debt.bud != null && String(debt.bud) === String(b.id));
  return (
    <FullView title={<span className="withpic">{b.photo ? <AttImg att={b.photo} alt="" className="logo" /> : '🎯'} {b.name || b.cat || 'Budget item'}{own.length > 0 && previouslyBoughtBadge}</span>}
      meta={<span className="mu">{[b.share || 'Personal', b.cat, payType, payType !== 'Free' ? b.rec || 'Monthly' : ''].filter(Boolean).join(' · ')}</span>}
      onClose={onClose} onEdit={onEdit}>
      <Stats>
        <Stat l="💸 Total spent" v={money(sum(all))} s={`${all.length} transactions · includes variations and child items`} />
        <Stat l="🎯 Spent on this item" v={money(sum(own))} s={`${own.length} transactions`} />
        <Stat l={`📅 Spent ${label}`} v={money(sum(currentOwn))} s="This item only" />
        <Stat l="💰 Budget amount" v={payType === 'Free' ? 'Free' : limit ? money(limit) : 'Not set'} s={payType === 'Free' ? 'No payment required' : limit ? `${money(Math.abs(limit - sum(currentOwn)))} ${sum(currentOwn) > limit ? 'over budget' : 'remaining'} ${label}` : undefined} />
        {payType === 'EMI' && +b.emiDownPayment > 0 ? <Stat l="💰 Down payment paid" v={moneyFine(b.emiDownPayment)} /> : null}
        {emi ? <Stat l="💳 EMIs left" v={`${emi.left} of ${emi.total}`} s={+b.emiAmount > 0 ? `${moneyFine(b.emiAmount)} per EMI · ${moneyFine(emi.left * +b.emiAmount)} left` : undefined} /> : null}
      </Stats>
      <div className="card">
        <h3>📦 Item details</h3>
        <p>{[b.area, b.wcat, b.kind, b.nw, stockText(b)].filter(Boolean).join(' · ')}</p>
        {activity ? <p>🧩 Activity list: <button type="button" className="lk" onClick={() => {
          findInList('act', activity.name);
          onClose();
          nav('lists', 'act');
        }}>{activity.name}</button></p> : null}
        {/* 📏 one base unit's price (e.g. 100 g), 🧾 the purchase price (purchase unit value × current price per 1 purchase unit) */}
        {+b.cur ? <p style={{ margin: '0 0 8px' }}>🛒 Current price: <b>{money(+b.cur)}</b>{b.buyUnit ? ` / ${b.buyUnit}` : !+b.baseQty && b.baseUnit ? ` / ${b.baseUnit}` : ''}{baseUnitPriceVal !== null ? <> · 📏 Base unit price: <b>{money(baseUnitPriceVal)}</b> <span className="mu">(for {unitText(b.baseQty, b.baseUnit)})</span></> : null}{+b.buyQty ? <> · 🧾 Purchase price: <b>{money(+b.buyQty * +b.cur)}</b> <span className="mu">({+b.buyQty} × {money(+b.cur)}{b.buyUnit ? ` a ${b.buyUnit}` : ''})</span></> : null}</p> : null}
        {upText ? <p style={{ margin: '0 0 8px' }}>⚖️ Price per base unit: <b>{upText}</b></p> : null}
        <CostBreakdown b={b} />
        {b.notes ? <RichText text={b.notes} /> : null}
      </div>
      <BudgetPriceCurve history={b.priceHistory} unit={b.buyUnit || b.baseUnit} />
      {debts.length ? <Card title="🤝 Related debt">
        <div className="tw"><table aria-label="Related debt">
          <thead><tr>
            <th scope="col">Debt</th>
            <th scope="col">Direction</th>
            <th scope="col">Balance</th>
            <th scope="col">Deadline</th>
          </tr></thead>
          <tbody>{debts.map((debt) => {
            const status = debtDeadlineStatus(debt.due);
            return <tr key={debt.id}>
              <th scope="row">{debt.name || debtName(debt, list('con'))}{debt.cleared ? <span className="tag">✓ Cleared</span> : null}</th>
              <td>{debt.direction === 'Lent' ? 'Lent' : 'Owed'}</td>
              <td>{moneyFine(debt.bal ?? debt.orig)}</td>
              <td>{status ? fmtDate(debt.due) + (debt.cleared ? '' : ` · ${status}`) : '—'}</td>
            </tr>;
          })}</tbody>
        </table></div>
      </Card> : null}
      {/* ⚖️ vendors' offers side by side: price, material, quantity… */}
      <VendorCompare b={b} />
      <h3>🧾 Transactions ({shown.length})</h3>
      <div className="fbar">
        <input type="search" aria-label="Search budget transactions" placeholder="Search transactions…" value={query} onChange={(e) => setQuery(e.target.value)} />
        <select aria-label="Transaction period" value={period} onChange={(e) => setPeriod(e.target.value)}><option value="all">All time</option><option value="current">Current period · {label}</option></select>
        <span className="fcount">Total: {money(sum(shown))}</span>
      </div>
      {shown.length ? <div className="card tw"><table>
        <thead><tr><th>Date / time</th><th>Transaction</th><th>Budget item</th><th>Paid to</th><th>Qty</th><th>Amount per qty</th><th>Amount</th><th>Payment</th><th>Notes</th></tr></thead>
        <tbody>{shown.map((r) => {
          const bank = list('bank').find((x: any) => String(x.id) === String(r.bank));
          const contact = list('con').find((x: any) => String(x.id) === String(r.con));
          return <tr key={r.id}>
            <td style={{ whiteSpace: 'nowrap' }}>{r.date ? fmtDate(r.date) : '—'}{r.time ? <div className="mu">{r.time}</div> : null}</td>
            <td><LinkText text={r.desc || r.cat || 'Expense'} />{r.brand ? <div className="mu">{r.brand}</div> : null}</td>
            <td>{budgetOf(r, budgets)?.name || '—'}</td>
            <td>{(r.direct ? r.brand : r.merch) || contact?.name || '—'}</td>
            <td>{r.qty || '—'}</td><td>{r.unit ? money(r.unit) : '—'}</td>
            <td style={{ whiteSpace: 'nowrap', fontWeight: 600 }}>{money(+r.amt || 0)}</td>
            <td>{r.pay || '—'}{bank ? <div className="mu">{bank.bank}{bank.acc ? ` ••${String(bank.acc).slice(-4)}` : ''}</div> : null}{r.payer === 'Someone else paid' ? <div className="mu">Someone else paid</div> : null}</td>
            <td style={{ minWidth: 180 }}>{r.notes ? <RichText text={r.notes} /> : '—'}</td>
          </tr>;
        })}</tbody>
      </table></div> : <Empty>{query.trim() ? 'No transactions match this search.' : 'No expenses recorded for this item in this period.'}</Empty>}
    </FullView>
  );
}



/* ---------- Expense analytics ---------- */

const PERIODS: [string, string][] = [['today', 'Today'], ['yday', 'Yesterday'], ['week', 'This week'], ['month', 'This month'], ['last', 'Last month'], ['3m', 'Last 3 months'], ['year', 'This year'], ['all', 'All time']];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** [from, to] date strings (inclusive) for a period; '' means open-ended. */
export function periodRange(p: string): [string, string] {
  const t = new Date(today() + 'T12:00'), y = t.getFullYear(), m = t.getMonth(), d = t.getDate();
  const monday = d - weekPos(t); // weeks start on the day chosen in Settings, as for weekly budgets
  if (p === 'today') return [today(), today()];
  if (p === 'yday' || p === 'yday-prev') { const x = ld(new Date(y, m, d - (p === 'yday' ? 1 : 2))); return [x, x]; }
  if (p === 'week') return [ld(new Date(y, m, monday)), today()];
  if (p === 'week-prev') return [ld(new Date(y, m, monday - 7)), ld(new Date(y, m, monday - 1))];
  if (p === 'month') return [ld(new Date(y, m, 1)), today()];
  if (p === 'last') return [ld(new Date(y, m - 1, 1)), ld(new Date(y, m, 0))];
  if (p === '3m') return [ld(new Date(y, m - 2, 1)), today()];
  if (p === 'year') return [`${y}-01-01`, today()];
  return ['', ''];
}

// payment methods with an icon, for analytics labels
const PAY_ICONS: Record<string, string> = { UPI: '📲', Cash: '💵', 'Debit card': '💳', 'Credit card': '💳', 'Net banking': '🏦', Wallet: '👛', Other: '🔹' };
const payLabel = (p: string) => (p ? `${PAY_ICONS[p] || '💳'} ${p}` : '❔ Not set');

/** Sum amounts by a key, largest first: [key, total, count]. */
type Groups = [string, number, number][] & { of?: (label: string) => any[] };
const groupSum = (rows: any[], key: (r: any) => string): Groups => {
  const g = new Map<string, [number, number]>();
  rows.forEach((r) => { const k = key(r) || '—'; const v = g.get(k) || [0, 0]; g.set(k, [v[0] + (+r.amt || 0), v[1] + 1]); });
  const out: Groups = [...g.entries()].map(([k, [v, n]]) => [k, v, n] as [string, number, number]).sort((a, b) => b[1] - a[1]);
  // the rows behind a slice or bar ("Other" is the groups too small to show on their own)
  out.of = (label) => {
    if (label !== 'Other' || g.has('Other')) return rows.filter((r) => (key(r) || '—') === label);
    const shown = new Set(out.slice(0, 7).map(([k]) => k));
    return rows.filter((r) => !shown.has(key(r) || '—'));
  };
  return out;
};

type CalendarTransaction = {
  key: string | number;
  date: string;
  amt: number | string;
  name: string;
  detail?: string;
  dir?: 'in' | 'out';
};
const calendarAmount = (amount = 0) => Number.isInteger(amount) ? money(amount) : moneyFine(amount);

type CalendarFlow = 'in' | 'out' | 'bank';
const CALENDAR_VIEWS = ['Week', 'Month', 'Quarter', 'Year', 'Month Wise View'] as const;
const BANK_CALENDAR_VIEWS = ['Month', 'Month Wise View'] as const;
type CalendarView = typeof CALENDAR_VIEWS[number];

function FinanceCalendar({ rows, label, flow }: { rows: CalendarTransaction[]; label: string; flow: CalendarFlow }) {
  const bank = flow === 'bank';
  const [view, setView] = useState<CalendarView>('Month');
  const monthWise = view === 'Month Wise View';
  const [anchor, setAnchor] = useState(today);
  const currentDay = today();
  const [selected, setSelected] = useState<string | null>(null);
  const dateAt = (year: number, month: number, day = 1) => new Date(year, month, day, 12);
  const current = new Date(anchor + 'T12:00');
  const year = current.getFullYear(), month = current.getMonth();
  const quarter = Math.floor(month / 3);
  const weekStart = current.getDate() - weekPos(current);
  const weekDates = Array.from({ length: 7 }, (_, i) => ld(dateAt(year, month, weekStart + i)));
  const startMonth = view === 'Month' ? month : view === 'Quarter' ? quarter * 3 : 0;
  const monthCount = view === 'Month' ? 1 : view === 'Quarter' ? 3 : 12;
  const period = monthWise ? 'year' : view.toLowerCase();
  const firstDay = view === 'Week' ? weekDates[0] : ld(dateAt(year, startMonth));
  const lastDay = view === 'Week' ? weekDates[6] : ld(dateAt(year, startMonth + monthCount, 0));
  const totals = new Map<string, { incoming: number; outgoing: number; transactions: CalendarTransaction[] }>();
  for (const row of rows) {
    const date = String(row.date || '');
    if (date < firstDay || date > lastDay) continue;
    const amount = Number(row.amt);
    if (!Number.isFinite(amount)) continue;
    const key = monthWise ? date.slice(0, 7) : date;
    const total = totals.get(key) || { incoming: 0, outgoing: 0, transactions: [] };
    if (row.dir === 'out') total.outgoing += amount;
    else total.incoming += amount;
    if (!monthWise) total.transactions.push(row);
    totals.set(key, total);
  }
  const selectedDay = selected ? totals.get(selected) : undefined;
  const move = (direction: number) => {
    const next = view === 'Week' ? dateAt(year, month, current.getDate() + 7 * direction)
      : dateAt(year, startMonth + monthCount * direction);
    setAnchor(ld(next));
  };
  const dayTile = (date: string) => {
    const total = totals.get(date);
    const incoming = calendarAmount(total?.incoming), outgoing = calendarAmount(total?.outgoing);
    const description = bank ? `${fmtDate(date)} · In ${incoming} · Out ${outgoing}` : `${fmtDate(date)} · ${incoming}`;
    return (
      <button type="button" key={date} className={`finance-calendar-day${total ? ' has-total' : ''}${date === currentDay ? ' is-today' : ''}`} data-date={date} data-past={date < currentDay || undefined}
        aria-label={`View transactions for ${description}`} aria-haspopup="dialog" onClick={() => setSelected(date)}>
        <time dateTime={date}>{Number(date.slice(-2))}{view === 'Week' ? ` ${MON[Number(date.slice(5, 7)) - 1]}` : ''}</time>
        {bank ? <>
          <span className="finance-calendar-in">In {incoming}</span>
          <span className="finance-calendar-out">Out {outgoing}</span>
        </> : <span className={`finance-calendar-${flow}`}>{incoming}</span>}
      </button>
    );
  };
  const weekdays = weekDays().map((day) => <div className="finance-calendar-weekday" key={day}>{day.slice(0, 3)}</div>);
  const monthGrid = (index: number) => (
    <div className="finance-calendar-grid">
      {weekdays}
      {Array.from({ length: weekPos(dateAt(year, index)) }, (_, i) => <div key={`empty-${i}`} aria-hidden="true" />)}
      {Array.from({ length: dateAt(year, index + 1, 0).getDate() }, (_, i) => dayTile(ld(dateAt(year, index, i + 1))))}
    </div>
  );
  return (
    <section className="card finance-calendar" data-flow={flow} aria-label={`${label} calendar`}>
      <div className="vtog" role="group" aria-label="Calendar view">
        {(bank ? BANK_CALENDAR_VIEWS : CALENDAR_VIEWS).map((option) => <button type="button" key={option} className={view === option ? 'on' : ''}
          aria-pressed={view === option} onClick={() => setView(option)}>{option}</button>)}
      </div>
      <div className="cn">
        <button type="button" className="fclear" aria-label={`Previous ${period}`} onClick={() => move(-1)}>‹</button>
        {view === 'Month' ? <input aria-label={`${label} month`} type="month" value={anchor.slice(0, 7)} onChange={(e) => { if (e.target.value) setAnchor(e.target.value + '-01'); }} />
          : <strong aria-live="polite">{view === 'Week' ? `${fmtDate(firstDay)} – ${fmtDate(lastDay)}` : view === 'Quarter' ? `Q${quarter + 1} ${year}` : year}</strong>}
        <button type="button" className="fclear" aria-label={`Next ${period}`} onClick={() => move(1)}>›</button>
        <button type="button" className="fclear" onClick={() => setAnchor(today())}>{`This ${period}`}</button>
      </div>
      {monthWise ? (
        <div className="tw">
          <table aria-label={`${label} monthly totals for ${year}`}>
            <thead><tr>
              <th scope="col">Month</th>
              {bank ? <><th scope="col">Money in</th><th scope="col">Money out</th></> : <th scope="col">Total</th>}
            </tr></thead>
            <tbody>{MON.map((name, index) => {
              const monthKey = ld(dateAt(year, index)).slice(0, 7);
              const total = totals.get(monthKey);
              return <tr key={monthKey}>
                <th scope="row">{name}</th>
                <td>{calendarAmount(total?.incoming)}</td>
                {bank ? <td>{calendarAmount(total?.outgoing)}</td> : null}
              </tr>;
            })}</tbody>
          </table>
        </div>
      ) : view === 'Week' ? <div className="finance-calendar-grid">{weekdays}{weekDates.map(dayTile)}</div>
        : view === 'Month' ? monthGrid(month)
        : <div className="finance-calendar-months">
          {Array.from({ length: monthCount }, (_, i) => startMonth + i).map((index) => (
            <section key={index} aria-label={`${MON[index]} ${year}`}>
              <h3>{MON[index]}</h3>
              {monthGrid(index)}
            </section>
          ))}
        </div>}
      {selected ? (
        <Popup title={`${label} · ${fmtDate(selected)}`} onClose={() => setSelected(null)}>
          {selectedDay ? <>
            <p>{bank ? `In ${calendarAmount(selectedDay.incoming)} · Out ${calendarAmount(selectedDay.outgoing)}` : `Total ${calendarAmount(selectedDay.incoming)}`}</p>
            <div className="tw">
              <table aria-label="Transactions for the selected day">
                <thead><tr><th scope="col">Transaction</th><th scope="col" style={{ textAlign: 'right' }}>Amount</th></tr></thead>
                <tbody>{selectedDay.transactions.map((entry) => (
                  <tr key={entry.key}>
                    <td style={{ whiteSpace: 'normal', overflowWrap: 'anywhere' }}>{entry.name}{entry.detail ? <div className="mu">{entry.detail}</div> : null}</td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{bank ? entry.dir === 'in' ? 'In ' : 'Out ' : ''}{calendarAmount(Number(entry.amt))}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </> : <Empty>No transactions for this day.</Empty>}
        </Popup>
      ) : null}
    </section>
  );
}

const financeCalendarView = (label: string, flow: CalendarFlow, renderRows: (rows: any[]) => CalendarTransaction[]) => ({
  id: 'calendar', label: 'Calendar', ic: '📅', showEmpty: true,
  render: (rows: any[]) => <FinanceCalendar rows={renderRows(rows)} label={label} flow={flow} />,
});

/** 🔎 The entries behind a slice or bar: newest first, each with its amount, and the total. */
function EntriesPopup({ title, rows, mode, onClose, editable = false }: { title: string; rows: any[]; mode: ChartMode; onClose: () => void; editable?: boolean }) {
  const toBank = useBankFlow();
  const list = rows.slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const subCategories = groupSum(rows, (r: any) => {
    const value = String(r.cat || '').replace(/\s*[>]\s*/g, SUB_SEP).trim();
    return value.includes(SUB_SEP) ? value : value ? `${value} (general)` : 'Not set';
  });
  const showSubCategories = rows.some((r: any) => String(r.cat || '').trim());
  return (
    <Popup title={title} onClose={onClose}>
      <p className="mu" style={{ marginTop: 0 }}>{list.length} {list.length === 1 ? 'entry' : 'entries'} · {money(list.reduce((a, r) => a + (+r.amt || 0), 0))}</p>
      {showSubCategories ? <>
        <h4 style={{ margin: '16px 0 8px' }}>By sub-category</h4>
        {mode === 'pie'
          ? <Pie title="" mode="pie" fmt={money} data={Object.fromEntries(subCategories.map(([label, value]) => [label, value]))} />
          : <HBars rows={subCategories} total={subCategories.reduce((sum, [, value]) => sum + value, 0)} wrap />}
      </> : null}
      {editable ? <Crud k="exp" empty="No transactions." noAdd editable confirmDelete="expense" filter={(r) => rows.some((x) => String(x.id) === String(r.id))} onEdited={(before, after) => toBank('exp', before, after)} onDeleted={(row) => toBank('exp', row, null)} /> : <div className="tw">
        <table>
          <thead><tr><th>Date</th><th>What</th><th style={{ textAlign: 'right' }}>Amount</th></tr></thead>
          <tbody>{list.map((r) => <tr key={r.id}><td style={{ whiteSpace: 'nowrap' }}>{fmtDate(r.date)}</td><td>{r.desc || r.type || r.name || '—'}{r.merch ? <span className="mu"> · {r.merch}</span> : null}</td><td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{money(r.amt)}</td></tr>)}</tbody>
        </table>
      </div>}
    </Popup>
  );
}

/** A spending breakdown as bars or a pie, whichever the Analytics toggle is set to. */
function Breakdown({ title, rows, total, mode, wrap, colors, editableEntries = false }: { title: string; rows: Groups; total: number; mode: ChartMode; wrap?: boolean; colors?: Record<string, string>; editableEntries?: boolean }) {
  // a slice or bar clicked: its entries in a pop-up
  const [open, setOpen] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const pick = rows.of ? setOpen : undefined;
  const pop = open && rows.of ? <EntriesPopup title={`${title.replace(/^\S+\s/, '')}: ${open}`} rows={rows.of(open)} mode={mode} onClose={() => setOpen(null)} editable={editableEntries} /> : null;
  const chart = mode === 'pie'
    ? <Pie title={title} mode="pie" fmt={money} data={Object.fromEntries(rows.map(([k, v]) => [k, v]))} onPick={pick} colors={colors} />
    : <Card title={title}><HBars rows={rows} total={total} title={title} wrap={wrap} onPick={pick} /></Card>;
  const fullChart = mode === 'pie'
    ? <Pie title="" mode="pie" fmt={money} data={Object.fromEntries(rows.map(([k, v]) => [k, v]))} onPick={pick} colors={colors} />
    : <Card title=""><HBars rows={rows} total={total} title={title} wrap={wrap} onPick={pick} /></Card>;
  return <>
    {pop}
    <div className="analytics-card">
      <button type="button" className="fclear analytics-expand" onClick={() => setExpanded(true)} aria-label={`Open ${title} in full screen`} title="Full screen">⛶</button>
      {chart}
    </div>
    {expanded ? <FullView title={title} onClose={() => setExpanded(false)}><div className="analytics-full-chart">{fullChart}</div></FullView> : null}
  </>;
}

/** A row's tags as chart labels ("#trip"), or "No tag". */
export const tagLabels = (r: any): string[] => { const t = [...new Set(([] as any[]).concat(r?.tags || []).map((x) => String(x).trim().replace(/^#+/, '')).filter(Boolean))]; return t.length ? t.map((x) => `#${x}`) : ['🔖 No tag']; };
/**
 * Like groupSum, for rows that can be in several groups (tags): a row's amount is split evenly between them, so the
 * groups still add up to the total; a group's rows are every row in it.
 */
export const groupSumMany = (rows: any[], keys: (r: any) => string[]): Groups => {
  const g = new Map<string, [number, number]>();
  rows.forEach((r) => { const ks = keys(r); ks.forEach((k) => { const v = g.get(k) || [0, 0]; g.set(k, [v[0] + (+r.amt || 0) / ks.length, v[1] + 1]); }); });
  const out: Groups = [...g.entries()].map(([k, [v, n]]) => [k, Math.round(v * 100) / 100, n] as [string, number, number]).sort((a, b) => b[1] - a[1]);
  out.of = (label) => {
    if (label !== 'Other' || g.has('Other')) return rows.filter((r) => keys(r).includes(label));
    const shown = new Set(out.slice(0, 7).map(([k]) => k));
    return rows.filter((r) => keys(r).some((k) => !shown.has(k)));
  };
  return out;
};
const budgetGroups = (rows: any[], key: (row: any) => string | string[], split = false): Groups => {
  const amounts = new Map<string, number>();
  rows.forEach((row) => {
    const keys = [].concat(key(row) || 'Not set').filter(Boolean);
    const labels = keys.length ? [...new Set(keys.map(String))] : ['Not set'];
    labels.forEach((label) => {
      const divisor = split ? labels.length : 1;
      amounts.set(label, (amounts.get(label) || 0) + (+row.lim || 0) / divisor);
    });
  });
  const out: Groups = [...amounts.entries()].map(([label, value]) => [label, value, rows.filter((row) => [].concat(key(row) || 'Not set').map(String).includes(label)).length] as [string, number, number]).sort((a, b) => b[1] - a[1]);
  out.of = (label) => label === 'Other' ? rows.filter((row) => !out.slice(0, 7).some(([shown]) => [].concat(key(row) || 'Not set').map(String).includes(shown))) : rows.filter((row) => [].concat(key(row) || 'Not set').map(String).includes(label));
  return out;
};

function BudgetDetailsPopup({ title, rows, mode, onClose }: { title: string; rows: any[]; mode: ChartMode; onClose: () => void }) {
  const categoryGroups = budgetGroups(rows, (b) => String(b.cat || '').trim() || 'Not set');
  return (
    <Popup title={title} onClose={onClose}>
      <p className="mu" style={{ marginTop: 0 }}>{rows.length} {rows.length === 1 ? 'budget' : 'budgets'} · {money(rows.reduce((sum, b) => sum + (+b.lim || 0), 0))}</p>
      <h4 style={{ margin: '16px 0 8px' }}>By category</h4>
      {mode === 'pie'
        ? <Pie title="" mode="pie" fmt={money} data={Object.fromEntries(categoryGroups.map(([label, value]) => [label, value]))} />
        : <HBars rows={categoryGroups} total={categoryGroups.reduce((sum, [, value]) => sum + value, 0)} wrap />}
      <div className="tw">
        <table>
          <thead><tr><th>Budget</th><th>Category</th><th style={{ textAlign: 'right' }}>Amount</th></tr></thead>
          <tbody>{rows.map((b) => <tr key={b.id}><td>{b.name || b.desc || '—'}</td><td>{b.cat || 'Not set'}</td><td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{money(+b.lim || 0)}</td></tr>)}</tbody>
        </table>
      </div>
    </Popup>
  );
}

function BudgetBreakdown({ title, rows, total, mode }: { title: string; rows: Groups; total: number; mode: ChartMode }) {
  const [open, setOpen] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const pick = (label: string) => {
    if (rows.of) setOpen(label);
  };
  const chart = mode === 'pie'
    ? <Pie title={title} mode="pie" fmt={money} data={Object.fromEntries(rows.map(([label, value]) => [label, value]))} onPick={pick} />
    : <Card title={title}><HBars rows={rows} total={total} title={title} wrap onPick={pick} /></Card>;
  const fullChart = mode === 'pie'
    ? <Pie title="" mode="pie" fmt={money} data={Object.fromEntries(rows.map(([label, value]) => [label, value]))} onPick={pick} />
    : <Card title=""><HBars rows={rows} total={total} title={title} wrap onPick={pick} /></Card>;
  return <>
    {open && rows.of ? <BudgetDetailsPopup title={`${title.replace(/^\S+\s/, '')}: ${open}`} rows={rows.of(open)} mode={mode} onClose={() => setOpen(null)} /> : null}
    <div className="analytics-card">
      <button type="button" className="fclear analytics-expand" onClick={() => setExpanded(true)} aria-label={`Open ${title} in full screen`} title="Full screen">⛶</button>
      {chart}
    </div>
    {expanded ? <FullView title={title} onClose={() => setExpanded(false)}><div className="analytics-full-chart">{fullChart}</div></FullView> : null}
  </>;
}

/** Horizontal bars, one hue: label · bar · amount and share. Hover (or focus) a row for the exact figures. */
function HBars({ rows, total, max = 8, title, wrap, onPick }: { rows: [string, number, number][]; total: number; max?: number; title?: string; wrap?: boolean; onPick?: (label: string) => void }) {
  if (!rows.length) return <Empty>No expenses in this period.</Empty>;
  // long tails fold into "Other" so the list stays readable
  const shown = rows.length > max ? [...rows.slice(0, max - 1), ['Other', rows.slice(max - 1).reduce((a, r) => a + r[1], 0), rows.slice(max - 1).reduce((a, r) => a + r[2], 0)] as [string, number, number]] : rows;
  const top = Math.max(...shown.map((r) => r[1]), 1);
  return (
    // `wrap`: long names (a category › its sub-category) go onto a second line instead of being cut short
    <div className={'hb' + (wrap ? ' hb-wrap' : '')}>
      {shown.map(([k, v, n]) => {
        const pct = total ? Math.round((v / total) * 100) : 0;
        const tip = `${k}: ${money(v)} · ${n} expense${n === 1 ? '' : 's'} · ${pct}% of total`;
        return (
          <div className={'hb-row' + (onPick ? ' pick' : '')} key={k} title={onPick ? `${tip} · click to see them` : tip} tabIndex={0} aria-label={tip} onClick={onPick ? () => onPick(k) : undefined} onKeyDown={onPick ? (e) => { if (e.key === 'Enter') onPick(k); } : undefined}>
            <span className="hb-l">{withIcon(k, title)}</span>
            <span className="hb-track"><i style={{ width: `${(v / top) * 100}%` }} /></span>
            <span className="hb-v">{money(v)} <small className="mu">{pct}%</small></span>
          </div>
        );
      })}
    </div>
  );
}

/** ⚖️ Which part of your split an expense goes to: investment and giving by its accounting head, category or name; else Need / Want. */
export const splitBucket = (r: any, buds: any[]): string => {
  const budgetType = budgetOf(r, buds)?.budgetType;
  if (budgetType === 'Investment') return 'invest';
  if (budgetType === 'Saving') return 'save';
  if (budgetType === 'Giving (Donations)') return 'give';
  if (budgetType === 'Expense') {
    const nw = needOrWant(r, buds);
    return nw === 'Need' ? 'needs' : nw === 'Want' ? 'wants' : '';
  }
  const t = `${r.acct || ''} ${r.cat || ''} ${r.desc || ''}`.toLowerCase();
  if (r.acct === 'Investment made' || /\b(invest\w*|sip|mutual funds?|stocks?|crypto|ppf|nps)\b/.test(t)) return 'invest';
  if (/\b(charity|donations?|donat\w*|gifts?|giving|give|dakshina|zakat|daan)\b/.test(t)) return 'give';
  if (/\b(savings?|recurring deposit|fixed deposit|rd|fd)\b/.test(t)) return 'save';
  const nw = needOrWant(r, buds);
  return nw === 'Need' ? 'needs' : nw === 'Want' ? 'wants' : '';
};
/**
 * ⚖️ Your spending against the split set in Budget › ⚙️ Settings, for the period shown: what each part should have been
 * (its share of the income) and what it was. Saving is what's left of the income; income is the period's earnings in
 * Money In, else the monthly income from Settings for that many days.
 */
function SplitCheck({ rows, buds, from, to, days }: { rows: any[]; buds: any[]; from: string; to: string; days: number }) {
  const { S } = useStore();
  const list = useScopedList();
  const split = S.budSplit;
  if (!split) return <p className="mu" style={{ fontSize: 13 }}>⚖️ Set how your money should split (needs, wants, investment, saving, give) in <b>Budget › ⚙️ Settings</b> to see here how your spending compares.</p>;
  const earned = sumOf(list('inc').filter((r: any) => !bizIds(r).length && (!r.type || r.type === 'Earning') && !r.owe && (!from || r.date >= from) && (!to || r.date <= to)), 'amt');
  const income = earned || (+split.income ? (+split.income * days) / 30.4 : 0);
  if (!income) return <p className="mu" style={{ fontSize: 13 }}>⚖️ Add this period’s earnings in Money In (or your monthly income in Budget › ⚙️ Settings) to compare your spending with your split.</p>;
  const mine = rows.filter((r: any) => !bizIds(r).length);
  const by: Record<string, number> = { needs: 0, wants: 0, invest: 0, save: 0, give: 0, '': 0 };
  mine.forEach((r: any) => { by[splitBucket(r, buds)] += +r.amt || 0; });
  const spent = sumOf(mine, 'amt');
  // saving: what's left after everything else (plus anything put into savings as an expense)
  const actual: Record<string, number> = { ...by, save: Math.max(0, income - (spent - by.save)) };
  // more than planned is bad for needs and wants, good for the rest; less, the other way round
  const goodMore = (k: string) => !['needs', 'wants'].includes(k);
  return (
    <div className="card split-check">
      <h4 style={{ marginTop: 0 }}>⚖️ Your spending vs your split <small className="mu" style={{ fontWeight: 400 }}>· income {money(Math.round(income))}{earned ? '' : ' (from Settings)'}</small></h4>
      <table className="bsplit">
        <thead><tr><th>Part</th><th>Planned</th><th>Actual</th><th /></tr></thead>
        <tbody>
          {BUD_SPLIT.map(([k, l]) => {
            const pct = +split[k] || 0, plan = (income * pct) / 100, act = actual[k] || 0, diff = Math.round(act - plan);
            const good = diff === 0 || (diff > 0) === goodMore(k);
            return (
              <tr key={k}>
                <td><b>{l}</b></td>
                <td>{money(Math.round(plan))} <small className="mu">{pct}%</small></td>
                <td>{money(Math.round(act))} <small className="mu">{Math.round((act / income) * 100)}%</small></td>
                <td style={{ color: good ? 'var(--gr)' : 'var(--rd)', fontWeight: 600 }}>{Math.abs(diff) < 1 ? '✓ On plan' : `${money(Math.abs(diff))} ${diff > 0 ? 'extra' : 'less'}`}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mu" style={{ fontSize: 12, marginBottom: 0 }}>
        {by[''] ? <>{money(Math.round(by['']))} of spending isn’t marked Need or Want, so it isn’t in a part yet. </> : null}
        Investment and giving are spotted by accounting head, category or name (e.g. SIP, mutual fund, charity, gift); saving is what’s left of the income.
      </p>
    </div>
  );
}

/** Expense analytics for one scope: `biz` '*' = everything, '' = personal, else that business's. */
const inScope = (biz: string) => (r: any) => biz === '*' || (biz ? inBiz(r, biz) : !bizIds(r).length);
export function ExpenseAnalytics({ biz = '*' }: { biz?: string }) {
  const list = useScopedList();
  const { S, list: allLists } = useStore();
  const scope = useScope();
  const [chart, setChart] = useChartMode('expenses', 'pie');
  const [p, setP] = useState('month');
  const [showUnbudgeted, setShowUnbudgeted] = useState(false);
  const exps = list('exp').filter(inScope(biz)), buds = list('bud').filter(inScope(biz)), allBuds = allLists('bud');
  // Explicit expense links remain authoritative even when the linked budget belongs to another scope/tab.
  const budgetForExpense = (r: any) => {
    const linked = String(r.bud ?? '').trim();
    return linked
      ? allBuds.find((b: any) => String(b.id) === linked) || allBuds.find((b: any) => String(b.name || '').trim().toLocaleLowerCase() === linked.toLocaleLowerCase())
      : r.bud !== undefined ? undefined : budgetOf(r, buds);
  };
  const [from, to] = periodRange(p);
  const rows = exps.filter((r: any) => (!from || r.date >= from) && (!to || r.date <= to));
  const total = sumOf(rows, 'amt');
  const gstByRate = new Map<number, number>();
  let gstPaise = 0, unknownGst = 0;
  const inferIndianGst = !S?.prof?.cur || S.prof.cur === 'INR';
  for (const row of rows) {
    const rate = expenseGstRate(row, inferIndianGst);
    if (rate === null) { unknownGst++; continue; }
    const paise = Math.round(gstAmounts(myShare(row), rate, true).tax * 100);
    gstPaise += paise;
    gstByRate.set(rate, (gstByRate.get(rate) || 0) + paise);
  }
  const serviceExpenses = rows.filter((r: any) => serviceMode(budgetForExpense(r)));
  const serviceTotal = sumOf(serviceExpenses, 'amt');
  // days covered, for the daily average
  const first = from || rows.reduce((a: string, r: any) => (r.date && r.date < a ? r.date : a), today());
  const days = Math.max(1, Math.round((new Date(to || today()).getTime() - new Date(first).getTime()) / 864e5) + 1);
  const biggest = rows.reduce((a: any, r: any) => (!a || +r.amt > +a.amt ? r : a), null);
  // 🔁 most frequent: the expenses you pay most often, by name (any case and spacing), most times first
  const freq = (() => {
    const by = new Map<string, { name: string; n: number; total: number; last: string }>();
    rows.forEach((r: any) => {
      const name = String(r.desc || budgetForExpense(r)?.name || '').trim();
      if (!name) return;
      const key = name.toLowerCase().replace(/\s+/g, ' ');
      const x = by.get(key) || { name, n: 0, total: 0, last: '' };
      x.n += 1; x.total += +r.amt || 0; if (String(r.date || '') > x.last) x.last = String(r.date || '');
      by.set(key, x);
    });
    return [...by.values()].filter((x) => x.n > 1).sort((a, b) => b.n - a.n || b.total - a.total).slice(0, 10);
  })();
  // budgeted = counted against one of your budgets; unbudgeted = no budget covers it
  const unplanned = rows.filter((r: any) => !budgetForExpense(r));
  const unplannedTotal = sumOf(unplanned, 'amt');
  // the bank account an expense was paid from, as "HDFC ••1234"
  const bankLabel = (id: any) => {
    const b = id ? list('bank').find((x: any) => String(x.id) === String(id)) : null;
    return b ? `🏦 ${b.bank}${b.acc ? ' ••' + String(b.acc).slice(-4) : ''}` : 'No account';
  };
  const wantsTotal = sumOf(rows, 'amt', (r: any) => (r.nw || budgetForExpense(r)?.nw) === 'Want');
  // compare with the period just before: today vs yesterday, this week vs last week, this month vs last month
  const prev: Record<string, [string, string]> = { today: ['yday', 'yesterday'], yday: ['yday-prev', 'the day before'], week: ['week-prev', 'last week'], month: ['last', 'last month'] };
  const [pf, pt] = prev[p] ? periodRange(prev[p][0]) : ['', ''];
  const prevTotal = prev[p] ? sumOf(exps, 'amt', (r) => r.date >= pf && r.date <= pt) : 0;
  const change = prev[p] && prevTotal ? Math.round(((total - prevTotal) / prevTotal) * 100) : null;


  return (
    <>
      {showUnbudgeted ? <EntriesPopup title="Unbudgeted expenses" rows={unplanned} mode={chart} onClose={() => setShowUnbudgeted(false)} editable /> : null}
      <TxCurve rows={exps} what="Expenses" />
      <div className="an-bar" style={{ flexWrap: 'wrap', gap: 8 }}>
        <div className="sub" role="group" aria-label="Period" style={{ margin: 0 }}>
          {PERIODS.map(([k, l]) => <button key={k} className={p === k ? 'on' : ''} onClick={() => setP(k)}>{l}</button>)}
        </div>
        <span style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <span className="mu" style={{ fontSize: 13 }}>Show charts as</span>
          <ChartModeToggle mode={chart} setMode={setChart} />
        </span>
      </div>
      <Stats>
        <Stat l={change !== null && change > 0 ? "📈 Total spent" : change !== null && change < 0 ? "📉 Total spent" : "💸 Total spent"} v={money(total)} s={change === null ? (prev[p] ? `${money(prevTotal)} ${prev[p][1]}` : undefined) : `${change > 0 ? '▲' : change < 0 ? '▼' : '='} ${Math.abs(change)}% vs ${prev[p][1]}`} c={change !== null && change > 0 ? 'var(--rd)' : undefined} />
        <Stat l="🧾 Expenses" v={rows.length} />
        <Stat l="📅 Daily average" v={money(total / days)} s={`over ${days} day${days === 1 ? '' : 's'}`} />
        <Stat l="🏆 Biggest expense" v={biggest ? money(biggest.amt) : '—'} s={biggest ? biggest.desc : undefined} />
        <Stat l="🔁 Most frequent" v={freq[0] ? freq[0].name : '—'} s={freq[0] ? `${freq[0].n} times · ${money(freq[0].total)}` : 'nothing paid twice yet'} />
        {scope !== 'work' ? <Stat l="🛍️ Spent on wants" v={money(wantsTotal)} s={total ? `${Math.round((wantsTotal / total) * 100)}% of spending` : undefined} /> : null}
        <Stat l="⚠️ Unbudgeted" v={money(unplannedTotal)} s={total ? `${Math.round((unplannedTotal / total) * 100)}% of spending · ${unplanned.length} expense${unplanned.length === 1 ? '' : 's'}` : undefined} c={unplannedTotal ? 'var(--am)' : undefined} onClick={unplanned.length ? () => setShowUnbudgeted(true) : undefined} />
      </Stats>
      {/* 🔧 Repairs & Maintenance: what keeping things working costs, apart from buying them */}
      {rows.some((r: any) => r.rm) ? (() => {
        const rmRows = rows.filter((r: any) => r.rm), rmTotal = sumOf(rmRows, 'amt');
        const months = Math.max(1, days / 30.4);
        return (
          <>
            <Stats>
              <Stat l="🔧 Repairs & maintenance" v={money(rmTotal)} s={total ? `${Math.round((rmTotal / total) * 100)}% of spending · ${rmRows.length} expense${rmRows.length === 1 ? '' : 's'}` : undefined} />
              <Stat l="📆 R&M a month" v={money(rmTotal / months)} s="average running cost" />
              <Stat l="🛒 Everything else" v={money(total - rmTotal)} s="purchases (CapEx) and other spending" />
            </Stats>
            <div className="an-grid">
              <Breakdown mode={chart} title="🛠️ R&M by type" rows={groupSum(rmRows, (r) => r.rmType || 'Not said')} total={rmTotal} />
              <Breakdown mode="bar" title="⚙️ R&M by equipment / asset" rows={groupSum(rmRows, (r) => list('bud').find((b: any) => String(b.id) === String(r.rmFor))?.name || 'Not said')} total={rmTotal} />
            </div>
          </>
        );
      })() : null}
      <Card title="Estimated GST on expenses">
        <p><b>{gstByRate.size ? moneyFine(gstPaise / 100) : '—'}</b></p>
        {[...gstByRate].sort(([a], [b]) => a - b).map(([rate, paise]) => (
          <div key={rate} className="row"><span>{rate}% GST</span><b>{moneyFine(paise / 100)}</b></div>
        ))}
        <p className="mu">GST included in your spending, including your share of group expenses.{unknownGst ? ` ${unknownGst} expense${unknownGst === 1 ? ' has' : 's have'} an unknown GST rate and ${unknownGst === 1 ? 'is' : 'are'} excluded.` : ''}</p>
      </Card>
      {biz === '' || (biz === '*' && scope !== 'work') ? <SplitCheck rows={rows} buds={buds} from={from} to={to} days={days} /> : null}
      {freq.length ? (
        <Card title="🔁 Most frequent expenses">
          <div className="tw"><table>
            <thead><tr><th>Expense</th><th>Times</th><th>Total</th><th>Average</th><th>Last paid</th></tr></thead>
            <tbody>{freq.map((x) => <tr key={x.name}><td className="tname"><b>{x.name}</b></td><td>{x.n}×</td><td>{money(x.total)}</td><td>{money(x.total / x.n)}</td><td>{x.last ? fmtDate(x.last) : '—'}</td></tr>)}</tbody>
          </table></div>
        </Card>
      ) : null}


      <div className="an-grid">
        {/* All: how much is personal and how much each business's */}
        {biz === '*' && scope === 'all' ? <Breakdown mode={chart} title="👥 Personal vs work" rows={groupSum(rows, (r) => (bizIds(r).length ? `🏢 ${list('biz').find((b: any) => String(b.id) === bizIds(r)[0])?.name || 'Work'}` : '👤 Personal'))} total={total} editableEntries /> : null}
        {scope !== 'all' ? <Breakdown mode={chart} title="🏷️ By category" rows={groupSum(rows, (r) => catLabel(list(FIN_CATS_KEY), topCat(r.cat)))} total={total} editableEntries /> : null}
        {scope !== 'all' ? <Breakdown mode={chart} title="🔖 By sub-category" rows={groupSum(rows, (r) => {
          const value = expenseCatValue(list(FIN_CATS_KEY), r.cat);
          return value.includes(SUB_SEP) ? catLabel(list(FIN_CATS_KEY), value) : value ? `${catLabel(list(FIN_CATS_KEY), value)} (general)` : '';
        })} total={total} wrap editableEntries /> : null}
        {rows.some((r: any) => r.itemCondition) ? <Breakdown mode={chart} title="🛍️ New vs second-hand" rows={groupSum(rows, (r) => r.itemCondition || 'Not set')} total={total} editableEntries /> : null}
        <div>
          <Breakdown mode={chart} title="🌐 Online vs offline services" rows={groupSum(serviceExpenses, (r) => serviceMode(budgetForExpense(r))!)} total={serviceTotal} editableEntries />
          <p className="mu" style={{ fontSize: 12 }}>Service expenses only, using the linked budget’s online/offline tags. Total: {money(serviceTotal)}.</p>
        </div>
        {/* 🏠 your own spending vs the household's (and shared with others) */}
        {scope !== 'work' && rows.some((r: any) => r.share === 'Household') ? <Breakdown mode={chart} title="🏠 Personal vs household" rows={groupSum(rows.filter((r: any) => r.share !== 'Work' && !bizIds(r).length), (r) => (r.share === 'Household' ? '🏠 Household' : r.share === 'Group' ? '🧑‍🤝‍🧑 Group (split)' : '👤 Personal'))} total={sumOf(rows.filter((r: any) => r.share !== 'Work' && !bizIds(r).length), 'amt')} editableEntries /> : null}
        <Breakdown mode={chart} title="🔖 By tag" rows={groupSumMany(rows, tagLabels)} total={total} editableEntries />
        <Breakdown mode={chart} title="💳 By payment method" rows={groupSum(rows, (r) => payLabel(r.pay))} total={total} editableEntries />
        <Breakdown mode={chart} title="🏦 By bank account" rows={groupSum(rows, (r) => bankLabel(r.bank))} total={total} editableEntries />
        <Breakdown mode={chart} title="🏪 Top paid to" rows={groupSum(rows, (r) => (String(r.merch || '').trim() ? '🏪 ' + String(r.merch).trim() + (r.direct ? ' (direct)' : '') : r.direct ? '🏷️ The brand (direct)' : '❔ Not set'))} total={total} editableEntries />
        {scope !== 'all' ? <Breakdown mode={chart} title="🏷️ Top brands" rows={groupSum(rows, (r) => (String(r.brand || '').trim() ? '🏷️ ' + String(r.brand).trim() : '❔ No brand'))} total={total} editableEntries /> : null}
        {scope !== 'all' && scope !== 'work' ? <Breakdown mode={chart} title="⚖️ Need vs want" rows={groupSum(rows, (r) => ({ Need: '🧺 Need', Want: '🛍️ Want' } as Record<string, string>)[needOrWant(r, buds)] || '❔ Not set')} total={total} editableEntries /> : null}
        {scope !== 'all' ? <Breakdown mode={chart} colors={{ '📌 Fixed cost': 'var(--s1)', '📈 Variable cost': 'var(--s2)' }} title="📐 Fixed vs variable cost" rows={groupSum(rows, (r) => {
          const costType = budgetForExpense(r)?.ctype;
          return costType === 'Fixed cost' ? '📌 Fixed cost' : '📈 Variable cost';
        })} total={total} editableEntries /> : null}
        {biz !== '' && scope !== 'all' ? <Breakdown mode={chart} colors={{ '🎯 Direct cost': 'var(--s1)', '🏢 Indirect cost': 'var(--s2)' }} title="🧭 Direct vs indirect cost" rows={groupSum(rows, (r) => {
          const costDirection = budgetForExpense(r)?.cdir;
          return costDirection === 'Direct cost' ? '🎯 Direct cost' : '🏢 Indirect cost';
        })} total={total} editableEntries /> : null}
        {/* (budgeted vs unbudgeted stays the last chart) */}
        {scope !== 'all' ? <Breakdown mode={chart} title="🎯 Budgeted vs unbudgeted" rows={groupSum(rows, (r) => (budgetForExpense(r) ? '🎯 Budgeted (in a budget)' : '⚠️ Unbudgeted (no budget)'))} total={total} editableEntries /> : null}
      </div>
    </>
  );
}

export function Expenses() {
  const { list, add, patch } = useStore();
  const [linked, setLinked] = useState<any>(null);
  const loggerApi = useRef<{ add: (defs?: Record<string, string>) => void } | null>(null);
  // personal expenses, or (biz) one business's (Work › Business): each in its own tab, so the two stay apart; '*' is All of them
  const bizName = (id: any) => list('biz').find((b: any) => String(b.id) === String(id))?.name || 'the business';
  // "To": a contact's name links the expense to them (their ledger); any other new name is added to Vendors
  const payee = (r: any) => {
    const m = String(r.merch || '').trim(), low = m.toLowerCase();
    const c = m ? list('con').find((x: any) => String(x.name || '').trim().toLowerCase() === low) : null;
    const conId = c ? String(c.id) : '';
    if (String(r.con || '') !== conId) patch('exp', r.id, { con: conId });
    if (m && !c && !list('ven').some((v: any) => String(v.name).trim().toLowerCase() === low))
      add('ven', { id: Date.now() + 1, name: m, logo: null, vcat: r.cat, web: '', phone: '', addr: '', notes: '', created: new Date().toISOString() });
    // a new brand joins Vendors (Brands) too
    const b = String(r.brand || '').trim();
    if (b && b.toLowerCase() !== low && !list('ven').some((v: any) => String(v.name).trim().toLowerCase() === b.toLowerCase()))
      add('ven', { id: Date.now() + 2, name: b, logo: null, vcat: r.cat, web: '', phone: '', addr: '', notes: '', created: new Date().toISOString() });
  };
  const autoAcct = (form: HTMLFormElement) => {
    const el = form.elements as any, box = el.acct as HTMLSelectElement | undefined;
    if (!box || (box.value && box.value !== box.dataset.auto)) return;
    const r = { debt: el.debt?.value || '', bud: el.bud?.value || undefined, cat: el.cat?.value || '' };
    const head = expHead(r, budgetOf(r, list('bud')));
    if (box.value !== head) { box.value = head; box.dataset.auto = head; }
  };
  const toBank = useBankFlow();
  // paid the brand directly: the brand is who you paid
  const direct = (r: any) => {
    const b = String(r.brand || '').trim();
    if (!r.direct || !b || String(r.merch || '').trim() === b) return r;
    patch('exp', r.id, { merch: b });
    return { ...r, merch: b };
  };
  // one saved without a head (e.g. from Quick capture) gets the one it works out to, so it shows in the table and filters
  // 🍲 named after a dish: linked to it (as a budget's name links to the budget)
  const dishOf = (r: any) => { const n = String(r.desc || '').trim().toLowerCase(); return n ? list('dish').find((d: any) => String(d.name || '').trim().toLowerCase() === n) : null; };
  const linkDish = (r: any) => { const d = dishOf(r), id = d ? d.id : null; if ((r.dish ?? null) !== id) patch('exp', r.id, { dish: id }); };
  // 🎓 named after a course (a paid one): linked to it, the same way
  const linkCourse = (r: any) => { const n = String(r.desc || '').trim().toLowerCase(), c = n ? list('crs').find((x: any) => String(x.title || '').trim().toLowerCase() === n) : null, id = c ? c.id : null; if ((r.crs ?? null) !== id) patch('exp', r.id, { crs: id }); };
  // 🍽️ eaten out (Diet › Dine out): also in the Food logger, with its date and time (once per expense)
  const dineOut = (r: any) => { const m = dineOutMeal(r); if (m && !list('meal').some((x: any) => String(x.fromExp ?? '') === String(r.id))) add('meal', m); };
  const keepAcct = (r: any) => { if (!r.acct) patch('exp', r.id, { acct: expHead(r, budgetOf(r, list('bud'))) }); };
  // 💼 Work: the table leaves out what's for personal spending (who it's shared with, splits, the time, the accounting head)
  const inWork = useScope() === 'work';
  const expenseColumns = C.exp.f.map((field) => field.n);
  const beforePayment = expenseColumns.slice(0, expenseColumns.indexOf('pay')).filter((name) => !['desc', 'time', 'wcat', 'pcatg', 'budgetLink'].includes(name));
  const expList = (biz?: string, logger = false, noAdd = false) => {
    const cats = biz ? bizCatList(list, biz === '*' ? undefined : [biz]) : list(FIN_CATS_KEY);
    return (
    <Crud
      key={logger ? 'expense-logger' : biz || 'personal'}
      k="exp"
      // ⧉ duplicate: the same expense again, dated today; its receipt isn't copied
      duplicable
      dupSameName
      dupReset={{ date: today(), time: '', att: null, emiPaid: '' }}
      // the tick box and Name stay put while the table scrolls sideways (the name is the first column)
      freeze
      tableOrder={['desc', ...beforePayment, 'bank', 'pay', '*', 'time', 'wcat', 'pcatg', 'budgetLink']}
      notesUnderName
      // the total of what's shown, following search and filters as they change
      fieldTotals={{ amt: (shown) => money(sumOf(shown, 'amt')) }}
      // the linked budget item's material and purchase unit after the name (not its colour)
      titleSuffix={(r) => { const b = budgetOf(r, list('bud')), look = b ? { ...b, color: [] } : null; return lookOf(look) ? <Look b={look} /> : null; }}
      // Use linked covers before automatically found budget pictures.
      picOf={(r) => expensePhoto(r, budgetOf(r, list('bud')), list)}
      empty={logger ? '' : biz === '*' ? 'No expenses yet.' : biz ? `No expenses for ${bizName(biz)} yet.` : 'No expenses yet.'}
      filter={logger ? () => false : biz === '*' ? undefined : (r) => (biz ? inBiz(r, biz) : !bizIds(r).length)}
      controller={logger ? (api) => { loggerApi.current = api; } : undefined}
      noAdd={noAdd}
      exportable="Expenses"
      hideSorts={['za']}
      tableHide={inWork ? ['rmFor', 'share', 'with', 'time', 'acct', 'nw'] : ['rmFor']}
      ownView={[
        { label: 'By category', ic: '🏷️', render: (rows, actions) => (
          <GroupedCards k="exp" rows={rows} none="No category"
            groupOf={(r) => topCat(r.cat || '')}
            subOf={(r) => String(r.cat || '').split(SUB_SEP)[1] || ''}
            subsOf={(g) => [].concat((cats.find((c: any) => c.name === g)?.subs || []) as any[])}
            subLabel={(sub, g) => { const ic = catIcon(cats, `${g}${SUB_SEP}${sub}`); return `${ic && ic !== catIcon(cats, g) ? ic + ' ' : ''}${sub}`; }}
            groupLabel={(g) => `${catIcon(cats, g) || '🏷️'} ${g}`}
            extraGroups={cats.map((c: any) => c.name)}
            onOpen={actions.edit}
            onMove={(r, g) => patch('exp', r.id, { cat: g === 'No category' ? '' : g, edited: new Date().toISOString() })}
            nameOf={(r) => r.desc || r.cat || 'Expense'}
            img={(r) => { const photo = expensePhoto(r, budgetOf(r, list('bud')), list); return photo ? <AttImg att={photo} alt="" className="logo" /> : <span className="logo-ic" aria-hidden="true">🧾</span>; }}
            badge={(r) => <span className="tag">{fmtDate(r.date)} · {money(r.amt)}</span>} />
        ) },
        { label: 'Curve', ic: '📈', render: (rows) => <TxCurve rows={rows} what="Expenses" /> },
        financeCalendarView('Expenses', 'out', (rows) => rows.map((row) => ({
          key: row.id, date: row.date, amt: row.amt, name: row.desc || row.cat || 'Expense', detail: row.merch,
        }))),
      ]}
      extra={[
        { l: 'Budgeted?', ic: '🎯', cell: (r) => { const b = budgetOf(r, list('bud')); return b ? <span className="tag">🎯 {b.name || b.cat}</span> : <span className="tag" style={{ color: 'var(--am)' }}>⚠️ Unbudgeted</span>; } },
        // a group expense: my share of it, and who owes whom
        ...(inWork ? [] : [{ l: 'Group split', ic: '👥', after: 'share', cell: (r: any) => {
          if (r.share !== 'Group') return null;
          const owed = groupOwed(r), n = [].concat(r.with || []).length + 1;
          return <span>My share <b>{money(myShare(r))}</b>{r.split === 'I pay all' ? <span className="mu"> (I pay all)</span> : r.split !== 'My share is a set amount' ? <span className="mu"> (÷{n})</span> : null}{owed ? <span style={{ color: owed > 0 ? 'var(--ac)' : 'var(--rd)' }}> · {owed > 0 ? `they owe me ${money(owed)}` : `I owe ${money(-owed)}`}</span> : null}</span>;
        } }]),
      ]}
      defaults={{ qty: '1', ...(biz && biz !== '*' ? { biz: String(biz), share: 'Work' } : {}), ...(logger ? { share: inWork ? 'Work' : 'Personal' } : {}) }}
      editable
      confirmDelete="expense"
      note={
        linked ? (
          <p className="mu" style={{ marginTop: 0 }}>🎯 Counts towards budget <b>{linked.name}</b>{linked.cat ? <> · {catLabel(list(FIN_CATS_KEY), linked.cat)}</> : null}
            {budgetPayType(linked) === 'Free' ? ' · 🆓 Free (no payment needed)' : null}
            {(() => {
              const emi = budgetEmi(linked, list('exp'));
              return emi ? ` · 💳 ${emi.left} of ${emi.total} EMIs left${+linked.emiAmount > 0 ? ` · ${moneyFine(linked.emiAmount)} per EMI` : ''}` : null;
            })()}
          </p>
        ) : (
          <p className="mu" style={{ marginTop: 0 }}>⚠️ <b>Unbudgeted</b> <InfoTip text="Not in any budget yet. Start typing a budget’s name to link it (its category is filled in for you); otherwise it counts as unplanned in Analytics." /></p>
        )
      }
      onFormReset={() => setLinked(null)}
      onAdded={(r) => { payee(direct(r)); keepAcct(r); linkDish(r); linkCourse(r); toBank('exp', null, r); dineOut(r); }}
      onEdited={(b, r) => { payee(direct(r)); keepAcct(r); linkDish(r); linkCourse(r); toBank('exp', b, r); }}
      // ✏️ change the ticked expenses together (business, date, category, paid to, place, bank account)
      bulk={(rows, clear) => <BulkExpense rows={rows} onDone={(pairs) => { pairs.forEach(([b, r]) => { payee(direct(r)); keepAcct(r); toBank('exp', b, r); }); clear(); }} />}
      onDeleted={(r) => toBank('exp', r, null)}
      prepEdit={(r) => {
        let row = r.bud === undefined ? { ...r, bud: String(budgetOf(r, list('bud'))?.id ?? '') } : r;
        // tagged for a business before "Related to" had Work: opens as Work, so editing keeps its business
        if (bizIds(row).length && row.share !== 'Work') row = { ...row, share: 'Work' };
        // saved with "Paid to / for" (a contact) before it joined "To": shows that contact's name
        if (row.con && !String(row.merch || '').trim()) row = { ...row, merch: list('con').find((c: any) => String(c.id) === String(row.con))?.name || '' };
        setLinked(list('bud').find((b: any) => String(b.id) === String(row.bud)) || null);
        return row;
      }}
      onChange={(form, name) => {
        // 📒 the accounting head follows what's filled in, until you pick one yourself
        queueMicrotask(() => autoAcct(form));
        const el = form.elements as any;
        if (name === 'amt') delete el.amt.dataset.emiAmount;
        if (name === 'emiPaid') {
          const plan = list('bud').find((item) => String(item.id) === el.bud.value);
          if (budgetPayType(plan) === 'EMI' && emiCount(plan?.emiTotal) && +plan.emiAmount > 0 && !el.unit.value
            && (!el.amt.value || el.amt.value === el.amt.dataset.emiAmount)) {
            const count = emiCount(el.emiPaid.value);
            setFieldValue(el.amt, count ? String(Math.round(count * +plan.emiAmount * 100) / 100) : '');
            el.amt.dataset.emiAmount = el.amt.value;
          }
        }
        if (name !== 'desc') return;
        // the expense is linked to the budget whose name it matches, and takes that budget's category
        const b = budgetNamed(el.desc.value, list('bud'));
        const prev = list('bud').find((x: any) => String(x.id) === el.bud.value);
        if (prev && prev !== b && el.emiPaid.value) {
          el.emiPaid.value = '';
          if (el.amt.value === el.amt.dataset.emiAmount) setFieldValue(el.amt, '');
        }
        setLinked(b || null);
        el.bud.value = b ? String(b.id) : '';
        // the expense carries the linked budget's tags; switching budgets swaps them
        if (prev !== b) {
          const drop = [].concat(prev?.tags || []) as string[];
          const own = chipValues(form, 'tags').filter((x) => !drop.includes(x));
          setChipValues(form, 'tags', [...new Set([...own, ...[].concat(b?.tags || [])])]);
        }
        if (!b) {
          // 🧾 a past expense by that name (the latest): what it was is the starting answer for what's still empty
          const nm = String(el.desc.value || '').trim().toLowerCase();
          const same = nm ? list('exp').filter((e: any) => String(e.desc || '').trim().toLowerCase() === nm).sort((x: any, y: any) => String(y.date || '').localeCompare(String(x.date || '')))[0] : null;
          if (same) {
            if (same.nw && el.nw && !el.nw.value) el.nw.value = same.nw;
            if (same.merch && el.merch && !el.merch.value) setFieldValue(el.merch, same.merch);
            if (same.brand && el.brand && !el.brand.value) setFieldValue(el.brand, same.brand);
            if (+same.unit && el.unit && !el.amt.value && !el.unit.value) setFieldValue(el.unit, String(same.unit));
          }
          // no budget by that name: guess the category (and sub-category) from the name — the last expense with the same
          // name, a category named in it, or common words — unless you've picked one yourself
          const auto = el.cat.dataset.auto || '';
          if (el.cat.value && el.cat.value !== auto) return;
          const work = el.share?.value === 'Work';
          const cats = work ? bizCatList(list, new FormData(form).getAll('biz').map(String)) : list(FIN_CATS_KEY);
          // 🍲 a dish from Diet › Dishes: its category is Diet
          const dish = !work && nm ? list('dish').find((d: any) => String(d.name || '').trim().toLowerCase() === nm) : null;
          if (dish) {
            const diet = String(cats.find((c: any) => /^diet$/i.test(String(c.name || '').trim()))?.name || 'Diet');
            if (diet !== el.cat.value) { el.cat.dataset.auto = diet; setSplitValue(el.cat, diet); }
            return;
          }
          const scopes = new FormData(form).getAll('biz').map(String);
          const inCategoryScope = (r: any) => !work || (!scopes.length ? !bizIds(r).length : !bizIds(r).length || bizIds(r).some((id) => scopes.includes(id)));
          const past = list('exp').filter((e: any) => (e.share === 'Work') === work && inCategoryScope(e)).slice().sort((x: any, y: any) => String(y.date || '').localeCompare(String(x.date || '')));
          const g = guessCategory(el.desc.value, cats, past);
          if (g && g !== el.cat.value) { el.cat.dataset.auto = g; setSplitValue(el.cat, g); }
          return;
        }
        el.cat.dataset.auto = b.cat;
        setSplitValue(el.cat, b.cat);
        // the budget's need / want is the starting answer for its expenses
        if (b.nw && el.nw && !el.nw.value) el.nw.value = b.nw;
        // and its price per piece (the budget's ideal price — or older budgets' price per piece — else its amount ÷ its qty), so Qty × price works out the total —
        // only while the expense's price and amount are still empty
        const unit = budPrice(b) || +b.unit || (+b.lim ? Math.round((+b.lim / (+b.qty || 1)) * 100) / 100 : 0);
        if (budgetPayType(b) === 'Cash' && unit && !el.amt.value && !el.unit.value) setFieldValue(el.unit, String(unit));
        const ms = [].concat(b.merch || []);
        if (ms.length === 1 && !el.merch.value) setFieldValue(el.merch, ms[0]);
      }}
    />
    );
  };
  const expenseLogger = (
    <>
      <div className="card" style={{ maxWidth: 720 }}>
        <h3 style={{ marginTop: 0 }}>📝 Expense Logger</h3>
        <p className="mu">Record an expense without opening the expense list.</p>
        <button type="button" className="btn" onClick={() => loggerApi.current?.add({ share: inWork ? 'Work' : 'Personal' })}>＋ Log an expense</button>
        <div className="crud-ghost">{expList(undefined, true)}</div>
      </div>
      <div style={{ marginTop: 16 }}>
        <h3>📋 Logged expenses</h3>
        <ListOrAnalytics list={expList('*', false, true)} analytics={<ExpenseAnalytics biz="*" />} />
      </div>
    </>
  );
  const expenseBudgetItems = (
    <Crud
      k="bud"
      filter={(budget) => !budget.arch && (budget.budgetType || 'Expense') === 'Expense'}
      noAdd
      empty="No budget items are assigned to Expense type."
    />
  );
  return (
    <Tabbed
      // next to a business's tab, the main one is your personal list
      label={tabBiz(list).length > 0 ? '👤 Personal' : 'Expenses'}
      main={<ListOrAnalytics list={expList()} analytics={<ExpenseAnalytics biz="" />} />}
      // always: 🗂️ All, then 👤 Personal, then each business
      before={[
        ['🗂️ All', <ListOrAnalytics key="all" list={expList('*')} analytics={<ExpenseAnalytics biz="*" />} />],
        ['🧾 Budget items', expenseBudgetItems],
      ]}
      more={[...tabBiz(list).map((b: any) => [`🏢 ${b.name}`, <ListOrAnalytics key={b.id} list={expList(String(b.id))} analytics={<ExpenseAnalytics biz={String(b.id)} />} />] as [string, ReactNode]), ['📝 Expense Logger', expenseLogger]]}
    />
  );
}
/** Personal receipts from work payments, displayed without recording a second transaction. */
export function workIncomeRows(list: (k: string) => any[], ownerName: string) {
  const name = String(ownerName || '').trim().toLocaleLowerCase();
  return list('exp').filter((e: any) => {
    if ((e.share !== 'Work' && !bizIds(e).length) || e.payer === 'Someone else paid' || !(+e.amt > 0)) return false;
    const c = rowContact(list, e);
    return !!c && (!!c.self || [c.name, c.nick].some((n) => name && String(n || '').trim().toLocaleLowerCase() === name));
  }).map((e: any) => {
    const business = bizIds(e).map((id) => list('biz').find((b: any) => String(b.id) === id)?.name).filter(Boolean).join(', ') || 'Work';
    const sender = list('con').find((c: any) => String(c.name || '').trim().toLocaleLowerCase() === business.toLocaleLowerCase());
    const sourceBank = list('bank').find((b: any) => String(b.id) === String(e.bank));
    const source = e.pay === 'Cash' ? 'Cash' : sourceBank ? `${sourceBank.bank || 'Bank'}${sourceBank.acc ? ' ••' + String(sourceBank.acc).slice(-4) : ''}` : '';
    return { id: `work-exp-${e.id}`, sourceExpense: e.id, share: 'Personal', date: e.date, type: 'Earning', amt: e.amt,
      receivedFrom: business + (source ? ` (${source})` : ''),
      acct: 'Other income', pay: e.pay, bank: e.pay === 'Cash' ? '' : holderBank(list, e) || '', con: sender?.id || '',
      notes: [business, e.desc || e.cat || 'Work payment'].join(' · '), owe: false, created: e.created, edited: e.edited };
  });
}

/** Money In analytics: totals for a period, money in vs money out, the last 6 months, and where it came from. */
function MoneyInAnalytics({ side }: { side: Side }) {
  const list = useScopedList();
  const { list: every, S } = useStore();
  // the account it went into (cash has none), named as in Banks
  const bankLabel = (r: any) => {
    if (r.pay === 'Cash') return '💵 Cash';
    const b = r.bank && every('bank').find((x: any) => String(x.id) === String(r.bank));
    return b ? `🏦 ${b.bank || 'Bank'}${b.acc ? ' ••' + String(b.acc).slice(-4) : ''}` : '❔ No account set';
  };
  const [chart, setChart] = useChartMode('moneyin', 'pie');
  const [p, setP] = useState('month');
  const transfers = side !== 'work' ? workIncomeRows(every, S.me?.name) : [];
  const all = [...list('inc').filter((r: any) => onSide(r, side)), ...transfers];
  const [from, to] = periodRange(p);
  const inRange = (r: any) => (!from || r.date >= from) && (!to || r.date <= to);
  const rows = all.filter(inRange);
  const total = sumOf(rows, 'amt');
  const out = sumOf(list('exp').filter(inRange), 'amt');
  const biggest = rows.reduce((a: any, r: any) => (!a || +r.amt > +a.amt ? r : a), null);
  const typeOf = (r: any) => String(r.type || 'Not set');
  const earnings = sumOf(rows, 'amt', (r: any) => typeOf(r).startsWith('Earning'));


  return (
    <>
      <TxCurve rows={all} what="Money in" />
      <div className="an-bar" style={{ flexWrap: 'wrap', gap: 8 }}>
        <div className="sub" role="group" aria-label="Period" style={{ margin: 0 }}>
          {PERIODS.map(([k, l]) => <button key={k} className={p === k ? 'on' : ''} onClick={() => setP(k)}>{l}</button>)}
        </div>
        <span style={{ marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <span className="mu" style={{ fontSize: 13 }}>Show charts as</span>
          <ChartModeToggle mode={chart} setMode={setChart} />
        </span>
      </div>
      <Stats>
        <Stat l="💰 Money in" v={money(total)} c="var(--ac)" s={`${rows.length} entr${rows.length === 1 ? 'y' : 'ies'}`} />
        <Stat l="📈 Earning" v={money(earnings)} s={`${rows.filter((r: any) => typeOf(r).startsWith('Earning')).length} earning entr${rows.filter((r: any) => typeOf(r).startsWith('Earning')).length === 1 ? 'y' : 'ies'}`} />
        <Stat l="💸 Money out" v={money(out)} c="var(--rd)" s="expenses in the same period" />
        <Stat l={total - out < 0 ? '⚠️ Shortfall' : '🐖 Left over'} v={money(Math.abs(total - out))} c={total - out < 0 ? 'var(--rd)' : undefined} s={total ? `${Math.round(((total - out) / total) * 100)}% of money in` : undefined} />
        <Stat l="🏆 Biggest" v={biggest ? money(biggest.amt) : '—'} s={biggest ? `${typeOf(biggest)} · ${fmtDate(biggest.date)}` : undefined} />
      </Stats>


      <div className="an-grid">
        <Breakdown mode={chart} title="🧩 By type" rows={groupSum(rows, (r) => topCat(typeOf(r)))} total={total} />
        <Breakdown mode={chart} title="🏦 By bank account" rows={groupSum(rows, (r) => bankLabel(r))} total={total} />
        <Breakdown mode={chart} title="👤 By received from" rows={groupSum(rows, (r) => r.receivedFrom || receivedFromName(every, r.con) || 'No one set')} total={total} />
        <Breakdown mode={chart} title="💳 By payment method" rows={groupSum(rows, (r) => payLabel(r.pay))} total={total} />
      </div>
    </>
  );
}

/** Money In; one ticked "Do I owe it?" is also a debt you owe (Finance › Debts), kept in step with it. */
/** 🗂️ All, 👤 Personal and 💼 Work tabs around a page that shows one side. */
// in 👤 Personal or 💼 Work mode (the switch at the top) just that side, its list and analytics alike; the tabs only in 🗂️ All
const SideTabs = ({ page: P }: { page: ComponentType<{ side: Side }> }) => {
  const scope = useScope();
  if (scope !== 'all') return <P key={scope} side={scope} />;
  return <Tabbed label="👤 Personal" before={[['🗂️ All', <P key="all" side="*" />]]} main={<P key="life" side="life" />} more={[['💼 Work', <P key="work" side="work" />]]} />;
};

export const Income = () => <SideTabs page={IncomeSide} />;
function IncomeSide({ side }: { side: Side }) {
  const toBank = useBankFlow();
  const { S, list, add, patch } = useStore();
  const ownerTransfers = side !== 'work' ? workIncomeRows(list, S.me?.name) : [];
  const debtFor = (r: any) => list('debt').find((d: any) => String(d.inc) === String(r.id));
  const syncDebts = (pairs: [any, any][]) => {
    const ids = new Set([...list('debt'), ...list('_trash').filter((entry) => entry.section === 'debt').map((entry) => entry.row)]
      .filter(Boolean).map((debt) => String(debt.id)));
    const edited = new Date().toISOString();
    for (const [before, receipt] of pairs) {
      const debt = debtFor(receipt);
      if (!tracksIncomeDebt(receipt)) {
        if (debt) patch('debt', debt.id, { inc: null, edited });
        continue;
      }
      if (debt) {
        const original = Number(debt.orig ?? debt.bal) || 0;
        const previousAmount = Number(before?.amt ?? receipt.amt) || 0;
        const { name, ...details } = incomeDebtDetails(receipt, list);
        const rename = !debt.name || (before && debt.name === incomeDebtDetails(before, list).name);
        patch('debt', debt.id, {
          ...details,
          ...(rename ? { name } : {}),
          ...(before?.date !== receipt.date || !debt.date ? { date: receipt.date || '' } : {}),
          orig: Math.max(0, original + (Number(receipt.amt) || 0) - previousAmount),
          edited,
        });
      } else if (!tracksIncomeDebt(before)) {
        add('debt', newIncomeDebt(receipt, list, ids));
      }
    }
  };
  return (
    <Tabbed label="💰 Money In" analytics={<MoneyInAnalytics side={side} />} main={
      <><Crud additionalRows={ownerTransfers} key={side} k="inc" filter={(r) => onSide(r, side)} defaults={sideDefaults(side)} exportable="Money In" empty="No money in yet." addLabel="Add" editable confirmDelete="money in" sortFields={['pay', 'type', 'con']}
        bulk={(rows, clear) => <BulkIncome rows={rows} onDone={(pairs) => {
          syncDebts(pairs);
          applyBankDeltas(incomeBulkBankDeltas(pairs, (r) => holderBank(list, r)), list('bank'), patch);
          clear();
        }} />}
        rowAct={(r) => r.sourceExpense ? <small className="mu" title="Edit this payment in Money Out">💼 From work payment</small> : null}
        ownView={[{ label: 'Curve', ic: '📈', render: (rows) => <TxCurve rows={rows} what="Money in" /> }, financeCalendarView('Money in', 'in', (rows) => rows.map((row) => ({
          key: row.id, date: row.date, amt: row.amt, name: row.type || 'Money in',
          detail: [row.receivedFrom || receivedFromName(list, row.con), row.notes].filter(Boolean).join(' · '),
        })))]}
        onAdded={(r) => { syncDebts([[null, r]]); toBank('inc', null, r); }} onEdited={(b, r) => { syncDebts([[b, r]]); toBank('inc', b, r); }} onDeleted={(r) => { const d = debtFor(r); if (d) patch('debt', d.id, { inc: null }); toBank('inc', r, null); }}
        extra={[{ l: 'Debt', ic: '🤝', cell: (r) => {
          const debt = debtFor(r);
          if (!debt) return null;
          const status = debt.arch ? 'Archived' : debt.cleared || (+debt.orig > 0 && +debt.bal === 0) ? 'Cleared' : '';
          return <span className="tag" title="In Finance › Debt">{status || `🤝 I owe ${money(+debt.bal || 0)}`}</span>;
        } }]} /></>
    } />
  );
}

/** 🏦 Keeps bank balances in step with money in and expenses (lib/bankflow). */
function useBankFlow() {
  const { list, patch } = useStore();
  return (k: 'inc' | 'exp' | 'rfd', before: any, after: any) => applyBankDeltas(bankDeltas(k, before, after, (r) => holderBank(list, r)), list('bank'), patch);
}

/** Savings goals with progress, plus what's actually being saved each month (money in − money out). */
/**
 * Emergency fund: essential spending × months to cover, against what's saved in "Emergency fund" savings goals.
 * Essentials are the average of the last 3 full months of expenses marked Need (all expenses if none are marked).
 */
function EmergencyFund() {
  const { S, setKey, list } = useStore();
  const exp = list('exp');
  const t = new Date(today() + 'T12:00');
  const last3 = Array.from({ length: 3 }, (_, i) => ld(new Date(t.getFullYear(), t.getMonth() - 1 - i, 1)).slice(0, 7));
  const anyNeed = exp.some((r: any) => r.nw === 'Need');
  const auto = Math.round(last3.reduce((a, m) => a + sumOf(exp, 'amt', (r) => ym(r.date) === m && (!anyNeed || r.nw === 'Need')), 0) / 3);
  const monthly = +S.efMonthly || auto;
  const months = +S.efMonths || 6;
  const target = monthly * months;
  const goals = list('sav').filter((g: any) => g.kind === 'Emergency fund');
  const saved = sumOf(goals, 'saved');
  const covered = monthly ? saved / monthly : 0;
  const left = Math.max(0, target - saved);
  const [draft, setDraft] = useState(S.efMonthly ? String(S.efMonthly) : '');
  return (
    <>
      <Card title="🛟 Your emergency fund">
        <form className="eg-set" onSubmit={(e) => { e.preventDefault(); setKey('efMonthly', +draft || 0); }}>
          <label>🧾 Essential spending a month
            <input type="number" min={0} step="any" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={auto ? `${auto} (from your Need expenses)` : 'e.g. 25000'} />
          </label>
          <label style={{ maxWidth: 200 }}>📆 Months to cover
            <select value={months} onChange={(e) => setKey('efMonths', +e.target.value)}>
              {[3, 6, 9, 12].map((m) => <option key={m} value={m}>{m} months</option>)}
            </select>
          </label>
          <button className="btn">Save</button>
        </form>
        <p className="mu" style={{ margin: '8px 0 0', fontSize: 12.5 }}>
          {S.efMonthly ? 'Using the amount you typed. Clear it and save to go back to the automatic figure.' : auto ? `Worked out from your ${anyNeed ? 'expenses marked “Need”' : 'expenses'} in the last 3 full months (${money(auto)} a month on average).` : 'Add expenses (marked Need / Want) or type your essential monthly spending.'} Most advice is 3–6 months; 6–12 if your income is irregular.
        </p>
      </Card>
      {monthly ? (
        <>
          <div className="eg-grid">
            <div className="card eg"><small>🎯 Target</small><b>{money(target)}</b><span className="mu">{money(monthly)} × {months} months</span></div>
            <div className="card eg"><small>💰 Saved</small><b>{money(saved)}</b><span className="mu">{goals.length ? `In ${goals.map((g: any) => g.name).join(', ')}` : 'No “Emergency fund” savings goal yet'}</span></div>
            <div className="card eg"><small>🗓️ Covers</small><b>{covered.toFixed(1)} months</b><span className="mu">of essential spending</span></div>
            <div className="card eg"><small>{left ? '⏳ Still needed' : '✅ Fully funded'}</small><b>{money(left)}</b><span className="mu">{left ? `≈ ${money(Math.ceil(left / 12))} a month to finish in a year` : 'Keep it topped up after you use it'}</span></div>
          </div>
          <Card>
            <div className="row"><span>Progress</span><b>{Math.min(100, Math.round((saved / target) * 100))}%</b></div>
            <Bar pct={(saved / target) * 100} />
            <small className="mu">The fund is what you’ve saved in savings goals of type “Emergency fund” (Savings tab → Add, Type: Emergency fund). Keep it somewhere you can get to quickly, like a savings account or liquid fund.</small>
          </Card>
        </>
      ) : null}
    </>
  );
}

export const Savings = () => <SideTabs page={SavingsSide} />;
function SavingsSide({ side }: { side: Side }) {
  const { list } = useStore();
  const goals = list('sav').filter((g: any) => onSide(g, side));
  const open = goals.filter((g: any) => g.status !== 'Reached');
  const saved = sumOf(goals, 'saved'), target = sumOf(goals, 'target');
  const t = new Date(today() + 'T12:00');
  // money in − money out for each of the last 6 months
  const months = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(t.getFullYear(), t.getMonth() - 5 + i, 1), key = ld(d).slice(0, 7);
    const v = sumOf(list('inc'), 'amt', (r) => onSide(r, side) && ym(r.date) === key) - sumOf(list('exp'), 'amt', (r) => onSide(r, side) && ym(r.date) === key);
    return { key, label: MON[d.getMonth()], v };
  });
  const thisMonth = months[5].v, avg = months.reduce((a, x) => a + x.v, 0) / 6;
  const mTop = Math.max(...months.map((x) => Math.abs(x.v)), 1);
  /** How much a goal still needs each month to reach its target by its date. */
  const perMonth = (g: any) => {
    const left = Math.max(0, (+g.target || 0) - (+g.saved || 0));
    if (!g.by || !left) return 0;
    const end = new Date(g.by + 'T12:00');
    const mths = Math.max(1, (end.getFullYear() - t.getFullYear()) * 12 + end.getMonth() - t.getMonth());
    return left / mths;
  };
  const card = (g: any) => {
    const pct = g.target ? Math.min(100, ((+g.saved || 0) / +g.target) * 100) : 0;
    const need = perMonth(g), late = g.by && g.by < today() && pct < 100;
    return (
      <>
        {g.photo ? <AttImg att={g.photo} alt={g.name} className="cph" /> : <div className="cph">{pct >= 100 ? '🎉' : '🐖'}</div>}
        <h4>{g.name}</h4>
        <div className="mu" style={{ fontSize: 13 }}>{[g.kind, g.status, g.by ? `by ${fmtDate(g.by)}` : ''].filter(Boolean).join(' · ')}</div>
        <div className="row"><b>{money(+g.saved || 0)}</b><span className="mu">of {money(+g.target || 0)} · {Math.round(pct)}%</span></div>
        <Bar pct={pct} cls={pct >= 100 ? '' : late ? 'o' : 'w'} />
        {pct >= 100 ? <small style={{ color: 'var(--ac)' }}>🎉 Goal reached</small>
          : late ? <small style={{ color: 'var(--rd)' }}>⚠️ Past the target date · {money((+g.target || 0) - (+g.saved || 0))} to go</small>
          : need ? <small className="mu">Save about <b>{money(need)}</b> a month to get there on time</small> : null}
        {g.notes ? <p style={{ margin: 0, fontSize: 13 }}>{g.notes}</p> : null}
      </>
    );
  };
  return (
    <Tabbed
      label="🐖 Goals"
      // your own safety net, so not on the Work side
      more={side === 'work' ? undefined : [['🛟 Emergency fund', <EmergencyFund key="ef" />]]}
      analytics={
        <>
          <Stats>
            <Stat l="🐖 Saved towards goals" v={money(saved)} s={target ? `${Math.round((saved / target) * 100)}% of ${money(target)}` : undefined} />
            <Stat l="🎯 Still to save" v={money(Math.max(0, target - saved))} s={`${open.length} goal${open.length === 1 ? '' : 's'} in progress`} />
            <Stat l="📅 Needed per month" v={money(open.reduce((a: number, g: any) => a + perMonth(g), 0))} s="to reach every goal on time" />
            <Stat l={thisMonth < 0 ? '⚠️ This month' : '💰 Saved this month'} v={money(Math.abs(thisMonth))} c={thisMonth < 0 ? 'var(--rd)' : 'var(--ac)'} s="money in − money out" />
            <Stat l="📈 Monthly average" v={money(avg)} s="last 6 months" />
          </Stats>
          <Card title="Saved each month (money in − money out)">
            <div className="cols" role="img" aria-label={'Saved per month: ' + months.map((x) => `${x.label} ${money(x.v)}`).join(', ')}>
              {months.map((x) => {
                const tip = `${x.label} ${x.key.slice(0, 4)}: ${x.v < 0 ? 'overspent ' : 'saved '}${money(Math.abs(x.v))}`;
                return (
                  <div className={'col' + (x.key === cm() ? ' cur' : '')} key={x.key} title={tip} tabIndex={0} aria-label={tip}>
                    <span className="cv">{x.key === cm() ? money(x.v) : ''}</span>
                    <span className="cbar"><i style={{ height: `${(Math.abs(x.v) / mTop) * 100}%`, background: x.v < 0 ? 'var(--rd)' : undefined }} /></span>
                    <span className="cl">{x.label}</span>
                  </div>
                );
              })}
            </div>
          </Card>
        </>
      }
      main={
        <>
          <Hint>Set a goal, how much it needs and by when — each card shows how much to put aside a month. Update “Saved so far” as you go.</Hint>
          <Crud key={side} k="sav" filter={(g) => onSide(g, side)} empty="No savings goals yet — add your first one." editable confirmDelete="savings goal" defaults={{ ...sideDefaults(side), status: 'Saving' }} card={card} />
        </>
      }
    />
  );
}

function BankInterest({ account }: { account: any }) {
  const estimate = bankInterestEstimate(account.bal, account.interestRate);
  if (!estimate) return null;
  return (
    <div className="bank-interest" aria-label="Estimated interest" title="Simple interest on the current balance, before tax, assuming the balance and rate stay the same">
      <b>{estimate.rate}% per year</b>
      <span>Est. {moneyFine(estimate.yearly)} yearly · {moneyFine(estimate.monthly)} monthly</span>
    </div>
  );
}

/** 💳 A bank card's balance, big: the amount (red below zero), the account type, and this month's money in and out. */
function BankBalance({ b }: { b: any }) {
  const { list } = useStore();
  const month = today().slice(0, 7);
  const txns = bankTxns(list, b.id).filter((x) => x.date.startsWith(month));
  const sum = (dir: 'in' | 'out') => txns.filter((x) => x.dir === dir).reduce((a, x) => a + x.amt, 0);
  const bal = +b.bal || 0, cin = sum('in'), cout = sum('out');
  return (
    <div className={'bank-bal' + (bal < 0 ? ' neg' : '')}>
      <div className="bank-bal-top"><span className="bank-bal-l">Balance</span>{b.atype ? <span className="bank-bal-type">{b.atype}</span> : null}</div>
      <div className="bank-bal-v">{b.bal === '' || b.bal == null ? <span className="mu">Not set</span> : money(bal)}</div>
      <BankInterest account={b} />
      {cin || cout ? <div className="bank-bal-m"><span className="in">↓ {money(cin)} in</span><span className="out">↑ {money(cout)} out</span><span className="mu">this month</span></div> : null}
    </div>
  );
}

/** 📋 An account's details to send someone (holder, bank, account number, IFSC, branch, type, UPI): never the card, CVV or login. */
export const bankDetailsText = (b: any, holder = '') => [
  holder ? `Account holder: ${holder}` : '',
  b.bank ? `Bank: ${b.bank}` : '',
  b.acc ? `Account number: ${b.acc}` : '',
  b.ifsc ? `IFSC: ${String(b.ifsc).toUpperCase()}` : '',
  b.branch ? `Branch: ${b.branch}` : '',
  b.atype ? `Account type: ${b.atype}` : '',
  b.upi ? `UPI ID: ${b.upi}` : '',
].filter(Boolean).join('\n');
function CopyBankDetails({ b }: { b: any }) {
  const { list } = useStore();
  const [done, setDone] = useState('');
  const holder = String(list('con').find((c: any) => String(c.id) === String(b.con))?.name || '');
  const text = bankDetailsText(b, holder);
  if (!text) return null;
  return (
    <button type="button" className="fclear" title={text} onClick={async (e) => {
      e.stopPropagation();
      try { await navigator.clipboard.writeText(text); setDone('✓ Copied'); } catch { setDone('✕ Couldn’t copy'); }
      setTimeout(() => setDone(''), 1600);
    }}>{done || '📋 Copy details'}</button>
  );
}

export function Banks() {
  const { list, add, patch } = useStore();
  const r = list('bank');
  // 📒 an account opened as its own page: its ledger
  const [openBank, setOpenBank] = useState<any>(null);
  const opened = openBank !== null ? r.find((b: any) => b.id === openBank) : null;
  // a bank that isn't in Vendors (Brands) yet is added there, with the account's logo
  const addVendor = async (b: any) => {
    const n = String(b.bank || '').trim();
    if (!n || list('ven').some((v: any) => String(v.name || '').trim().toLowerCase() === n.toLowerCase())) return;
    const id = Date.now() + 1;
    add('ven', { id, name: n, logo: await copyAtt(b.logo, `ven-${id}-logo`), vcat: '', web: '', phone: '', addr: '', notes: '', created: new Date().toISOString() });
  };
  // the businesses an account is for: picked on it, or (Work › Business) that business's bank
  const usedBy = (b: any) => [...new Set([...bizIds(b), ...list('biz').filter((x: any) => String(x.bank) === String(b.id)).map((x: any) => String(x.id))])];
  const bankBiz = list('biz').filter((x: any) => !['Closed', 'Sold'].includes(x.status) && r.some((b: any) => b.share !== 'Personal' && usedBy(b).includes(String(x.id))));
  // a tab's accounts: '*' all, a business's id, or (none) the personal ones
  // 🗄️ archived accounts (closed, no longer used) leave the list for a folded Archived section; 📤 brings one back
  const archBtn = (b: any) => <button type="button" className="x" title={b.arch ? 'Unarchive' : 'Archive'} aria-label={`${b.arch ? 'Unarchive' : 'Archive'} ${b.bank || 'account'}`} onClick={(e) => { e.stopPropagation(); patch('bank', b.id, { arch: !b.arch, edited: new Date().toISOString() }); }}>{b.arch ? '📤' : '🗄️'}</button>;
  const inTab = (biz?: string) => (b: any) => (biz === '*' ? true : biz ? usedBy(b).includes(biz) : (b.share ? b.share !== 'Work' : !usedBy(b).length));
  const bankList = (biz?: string) => (
        <>
          <Hint>Account numbers show only the last 4 digits — click one to show it. Balances count toward your net worth, and keep up as you go: money in to an account adds to it, an expense paid from one takes from it (editing or deleting either puts it right).</Hint>
          {bankCrud(biz, false)}
          <ArchivedFold n={r.filter((b: any) => b.arch && inTab(biz)(b)).length} id="bank">{bankCrud(biz, true)}</ArchivedFold>
        </>
  );
  const bankCrud = (biz: string | undefined, archived: boolean) => (
          <Crud
            key={(biz || 'personal') + (archived ? '-arch' : '')}
            k="bank"
            filter={(b) => !!b.arch === archived && inTab(biz)(b)}
            rowAct={(b) => <><DownloadBankStatement b={b} compact />{archBtn(b)}</>}
            // ✋ drag accounts into your own order (↺ Reset order puts it back)
            reorderable
            defaults={biz && biz !== '*' ? { share: 'Work', biz: [biz] } : { share: 'Personal' }}
            empty="No bank accounts added yet."
            editable
            onAdded={addVendor}
            onEdited={(_, b) => addVendor(b)}
            confirmDelete="bank account"
            fieldTotals={{ bal: (shown) => money(sumOf(shown, 'bal')) }}
            ownView={financeCalendarView('Banks', 'bank', (accounts) => accounts.flatMap((account) => {
              const name = `${account.bank || 'Bank'}${account.acc ? ' ••' + String(account.acc).slice(-4) : ''}`;
              return bankTxns(list, account.id).map((entry) => ({
                ...entry, key: `${account.id}:${entry.key}`, name: entry.what,
                detail: [name, entry.kind, entry.who].filter(Boolean).join(' · '),
              }));
            }))}
            onOpen={(b) => setOpenBank(b.id)}
            // 💳 on each card the balance is the first thing you see, big (the table keeps its Balance column and total),
            // with 🎯 what the account is for highlighted above it
            cardTop={(b) => <>{String(b.purpose || '').trim() ? <span className="bank-purpose">🎯 {String(b.purpose).trim()}</span> : null}<BankBalance b={b} /></>}
            galleryHide={['bal', 'purpose', 'interestRate', 'estimatedInterest']}
            // the businesses that use this account (picked here, or in Work › Business)
            extra={[{ l: 'Business', ic: '🏢', cell: (b) => { const bs = list('biz').filter((x: any) => usedBy(b).includes(String(x.id))); return bs.length ? bs.map((x: any) => <span key={x.id} className="tag">🏢 {x.name}</span>) : null; } },
              { l: 'Copy details', ic: '📋', cell: (b) => <CopyBankDetails b={b} /> },
              { l: 'Ledger', ic: '📒', cell: (b) => { const n = bankTxns(list, b.id).length; return <button type="button" className="fclear" onClick={() => setOpenBank(b.id)}>📒 {n ? `${n} entr${n === 1 ? 'y' : 'ies'}` : 'Ledger'}</button>; } }]}
          />
  );
  const sv = sumOf(r, 'bal', (x) => x.atype === 'Savings' || x.atype === 'Salary');
  return (
    <>
    <Tabbed
      label={bankBiz.length ? '👤 Personal' : 'Banks'}
      // always: 🗂️ All, then 👤 Personal, then each business
      before={bankBiz.length ? [['🗂️ All', bankList('*')]] : undefined}
      more={bankBiz.map((x: any) => [`🏢 ${x.name}`, bankList(String(x.id))] as [string, ReactNode])}
      analytics={
        <Stats>
          <Stat l="Accounts" v={r.length} />
          <Stat l="Total balance" v={money(sumOf(r, 'bal'))} />
          <Stat l="Savings + Salary" v={money(sv)} />
        </Stats>
      }
      main={bankList()}
    />
    {opened ? <BankLedger b={opened} onClose={() => setOpenBank(null)} /> : null}
    </>
  );
}

/** 👤 The contact an expense paid (Paid to) or money in came from (Received from): picked, or matched by name. */
export function rowContact(list: (k: string) => any[], r: any) {
  const cons = list('con');
  if (r?.con) { const c = cons.find((x: any) => String(x.id) === String(r.con)); if (c) return c; }
  const m = String(r?.merch || '').trim().toLowerCase();
  return m ? cons.find((x: any) => String(x.name || '').trim().toLowerCase() === m) || null : null;
}
/** That contact's bank account here (Banks › Account holder), if any: the first one linked to them. */
export function holderBank(list: (k: string) => any[], r: any): string | null {
  const c = rowContact(list, r);
  const b = c ? list('bank').find((x: any) => String(x.con ?? '') === String(c.id)) : null;
  return b ? String(b.id) : null;
}

/** 📒 What went through an account, newest first: money in and refunds received in, expenses and refunds given out (not cash, nor what someone else paid). */
type BankTxn = { key: string; date: string; what: string; who: string; amt: number; dir: 'in' | 'out'; kind: string };
export function bankTxns(list: (k: string) => any[], bankId: any): BankTxn[] {
  const mine = (r: any) => String(r.bank ?? '') === String(bankId) && r.pay !== 'Cash';
  const cons = list('con'), conName = (id: any) => (id ? cons.find((c: any) => String(c.id) === String(id))?.name || '' : '');
  const out: BankTxn[] = [
    ...list('inc').filter((r: any) => mine(r) && +r.amt).map((r: any): BankTxn => ({ key: `inc:${r.id}`, date: String(r.date || ''), what: r.notes || r.type || 'Money in', who: receivedFromName(list, r.con), amt: +r.amt, dir: 'in', kind: r.type === 'Refund' ? '↩️ Refund received' : `💰 ${r.type || 'Money in'}` })),
    ...list('exp').filter((r: any) => mine(r) && r.payer !== 'Someone else paid' && +r.amt).map((r: any): BankTxn => ({ key: `exp:${r.id}`, date: String(r.date || ''), what: r.desc || r.cat || 'Expense', who: String(r.merch || ''), amt: +r.amt, dir: 'out', kind: '🧾 Expense' })),
    ...list('rfd').filter((r: any) => mine(r) && +r.amt).map((r: any): BankTxn => ({ key: `rfd:${r.id}`, date: String(r.date || ''), what: r.notes || 'Refund', who: conName(r.con), amt: +r.amt, dir: 'out', kind: '↩️ Refund given' })),
  ];
  // 🔁 transfers: out to the other account (or cash), in from it
  const placeName = (id: any) => { if (String(id) === CASH) return '💵 Cash in hand'; const x = list('bank').find((y: any) => String(y.id) === String(id)); return x ? `${x.bank}${x.acc ? ' ••' + String(x.acc).slice(-4) : ''}` : ''; };
  list('xfer').filter((r: any) => +r.amt && String(r.from) !== String(r.to) && (String(r.from) === String(bankId) || String(r.to) === String(bankId))).forEach((r: any) => {
    const outOf = String(r.from) === String(bankId);
    out.push({ key: `xfer:${r.id}`, date: String(r.date || ''), what: r.notes || 'Transfer', who: placeName(outOf ? r.to : r.from), amt: +r.amt, dir: outOf ? 'out' : 'in', kind: '🔁 Transfer' });
  });
  // 👤 its holder's side: what expenses paid them came in, what money in received from them went out
  const banks = list('bank'), here = banks.find((x: any) => String(x.id) === String(bankId));
  if (here?.con) {
    const bankName = (id: any) => { const x = banks.find((y: any) => String(y.id) === String(id)); return x ? `${x.bank}${x.acc ? ' ••' + String(x.acc).slice(-4) : ''}` : ''; };
    const payer = (r: any) => (bizIds(r).length ? list('biz').find((x: any) => String(x.id) === bizIds(r)[0])?.name : '') || bankName(r.bank) || 'You';
    list('exp').filter((r: any) => holderMove('exp', r, (x) => holderBank(list, x))?.[0] === String(bankId)).forEach((r: any) =>
      out.push({ key: `expc:${r.id}`, date: String(r.date || ''), what: r.desc || r.cat || 'Payment', who: payer(r), amt: +r.amt, dir: 'in', kind: '👤 Paid to holder' }));
    list('inc').filter((r: any) => holderMove('inc', r, (x) => holderBank(list, x))?.[0] === String(bankId)).forEach((r: any) =>
      out.push({ key: `incc:${r.id}`, date: String(r.date || ''), what: r.notes || r.type || 'Payment', who: payer(r), amt: +r.amt, dir: 'out', kind: '👤 Paid by holder' }));
  }
  return out.sort((a, b) => b.date.localeCompare(a.date) || a.key.localeCompare(b.key));
}

function bankBalancesAfter(txns: BankTxn[], balance: number) {
  let running = balance;
  const after = new Map<string, number>();
  for (const txn of txns) {
    after.set(txn.key, running);
    running -= txn.dir === 'in' ? txn.amt : -txn.amt;
  }
  return after;
}

function DownloadBankStatement({ b, compact }: { b: any; compact?: boolean }) {
  const { list } = useStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const download = async (format: 'CSV' | 'PDF') => {
    setError('');
    const txns = bankTxns(list, b.id);
    const hasBalance = b.bal != null && b.bal !== '' && Number.isFinite(Number(b.bal));
    const balances = bankBalancesAfter(txns, Number(b.bal));
    const textCell = (value: string) => format === 'CSV' && (/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(value)) ? "'" + value : value;
    const amountCell = (value: number) => format === 'PDF' ? moneyFine(value) : value;
    const statement = {
      name: `${b.bank || 'Bank'}${b.acc ? ' ending ' + String(b.acc).slice(-4) : ''} statement`,
      head: ['Date', 'Type', 'Particulars', 'From / to', 'Money in', 'Money out', 'Balance after entry'],
      rows: txns.map((txn) => [
        textCell(txn.date), textCell(txn.kind), textCell(txn.what), textCell(txn.who),
        txn.dir === 'in' ? amountCell(txn.amt) : '', txn.dir === 'out' ? amountCell(txn.amt) : '',
        hasBalance ? amountCell(Number(balances.get(txn.key)?.toFixed(2))) : '',
      ]),
    };
    if (format === 'CSV') { toCSV(statement); return; }
    setBusy(true);
    try {
      await sheetToPDF(statement, 'No transactions recorded for this account.');
    } catch {
      setError('Could not download the PDF. Try again.');
    } finally {
      setBusy(false);
    }
  };
  return <>
    {(['CSV', 'PDF'] as const).map((format) => {
      const label = `Download bank statement (${format})`;
      const icon = format === 'PDF' ? '📄' : '⬇️';
      return <button key={format} type="button" className={compact ? 'x' : 'fclear'} title={label} aria-label={label} disabled={busy && format === 'PDF'} onClick={(event) => {
        event.stopPropagation();
        void download(format);
      }}>{compact ? icon : `${icon} ${busy && format === 'PDF' ? 'Preparing PDF…' : label}`}</button>;
    })}
    {error ? <span role="status">{error}</span> : null}
  </>;
}

function BankLedger({ b, onClose }: { b: any; onClose: () => void }) {
  const { list } = useStore();
  const [tab, setTab] = useState<'all' | 'in' | 'out'>('all');
  const txns = bankTxns(list, b.id);
  const ins = txns.filter((t) => t.dir === 'in'), outs = txns.filter((t) => t.dir === 'out');
  const total = (ts: BankTxn[]) => ts.reduce((a, t) => a + t.amt, 0);
  // the balance after each entry, worked back from today's balance (newest first)
  const after = bankBalancesAfter(txns, +b.bal || 0);
  const shown = tab === 'in' ? ins : tab === 'out' ? outs : txns;
  const name = `${b.bank || 'Bank'}${b.acc ? ' ••' + String(b.acc).slice(-4) : ''}`;
  return (
    <FullView title={<span className="withpic">{b.logo ? <AttImg att={b.logo} alt="" className="logo" /> : '🏦'} {name} · Ledger</span>} meta={b.atype ? <span className="mu">{b.atype}</span> : null} onClose={onClose}>
      <Stats>
        <Stat l="🧾 Balance now" v={money(+b.bal || 0)} />
        <Stat l="💰 Money in" v={money(total(ins))} c="var(--ac)" s={`${ins.length} entr${ins.length === 1 ? 'y' : 'ies'}`} />
        <Stat l="💸 Money out" v={money(total(outs))} c="var(--rd)" s={`${outs.length} entr${outs.length === 1 ? 'y' : 'ies'}`} />
      </Stats>
      <BankInterest account={b} />
      <DownloadBankStatement b={b} />
      <div className="sub" role="tablist" aria-label="Ledger">
        {([['all', `📒 Ledger (${txns.length})`], ['in', `💰 Money in (${ins.length})`], ['out', `💸 Money out (${outs.length})`]] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      {shown.length ? (
        <div className="tw">
          <table>
            <thead>
              <tr>
                <th>Date</th><th>Type</th><th>Particulars</th><th>{tab === 'in' ? 'Received from' : tab === 'out' ? 'Paid to' : 'From / to'}</th>
                {tab !== 'out' ? <th style={{ textAlign: 'right' }}>Money in<div className="thtot">Total: {money(total(shown.filter((t) => t.dir === 'in')))}</div></th> : null}
                {tab !== 'in' ? <th style={{ textAlign: 'right' }}>Money out<div className="thtot">Total: {money(total(shown.filter((t) => t.dir === 'out')))}</div></th> : null}
                {tab === 'all' ? <th style={{ textAlign: 'right' }}>Balance</th> : null}
              </tr>
            </thead>
            <tbody>
              {shown.map((t) => (
                <tr key={t.key}>
                  <td style={{ whiteSpace: 'nowrap' }}>{t.date ? fmtDate(t.date) : '—'}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{t.kind}</td>
                  <td>{t.what}</td>
                  <td>{t.who || '—'}</td>
                  {tab !== 'out' ? <td style={{ textAlign: 'right', whiteSpace: 'nowrap', color: 'var(--ac)' }}>{t.dir === 'in' ? money(t.amt) : ''}</td> : null}
                  {tab !== 'in' ? <td style={{ textAlign: 'right', whiteSpace: 'nowrap', color: 'var(--rd)' }}>{t.dir === 'out' ? money(t.amt) : ''}</td> : null}
                  {tab === 'all' ? <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{money(after.get(t.key) || 0)}</td> : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <Empty>{tab === 'in' ? 'No money in to this account yet.' : tab === 'out' ? 'No money out of this account yet.' : 'Nothing has gone through this account yet. Pick it as the bank account on money in, expenses or refunds.'}</Empty>}
      <p className="mu" style={{ fontSize: 12 }}>Balance after each entry is worked back from today’s balance. Cash payments, and expenses someone else paid, don’t go through the bank.</p>
    </FullView>
  );
}

/* ---------- A budget's cost broken down into smaller periods (calendar time: 365 days a year) ---------- */

// days in each repeat, and the smaller periods shown for it
const PERIOD_DAYS: Record<string, number> = { Yearly: 365, Quarterly: 365 / 4, Monthly: 365 / 12, Weekly: 7 };
const COST_PERIODS: [string, string, number][] = [['quarter', 'Per quarter', 365 / 4], ['month', 'Per month', 365 / 12], ['week', 'Per week', 7], ['day', 'Per day', 1], ['hour', 'Per hour', 1 / 24], ['minute', 'Per minute', 1 / 1440], ['second', 'Per second', 1 / 86400]];
const BUDGET_COST_COLUMNS = ['Per week', 'Per day', 'Per hour', 'Per minute', 'Per second'];
/** [label, cost] for each shorter period, using the configured working week and day. */
export function costBreakdown(b: any, amt = +b.lim || 0, workingHours?: number, workingDays?: number): [string, number][] {
  if (budgetPayType(b) === 'Free') return [];
  const rec = budgetPayType(b) === 'EMI' && (!b.rec || b.rec === 'One-time') ? 'Monthly' : (b.rec || 'Monthly');
  const hours = workingHours && workingHours > 0 && workingHours <= 24 ? workingHours : undefined;
  const days = PERIOD_DAYS[rec] || (rec === 'Daily' && hours ? 1 : 0);
  if (!days || !amt) return [];
  const daysPerWeek = workingDays && Number.isInteger(workingDays) && workingDays >= 1 && workingDays <= 7 ? workingDays : 7;
  const dailyCost = amt / (rec === 'Daily' ? days : days * daysPerWeek / 7);
  const shorter = COST_PERIODS.filter(([, , d]) => d < days - 0.01)
    .map(([, l, d]) => [l, d <= 1 ? dailyCost * d * (hours && d < 1 ? 24 / hours : 1) : (amt / days) * d] as [string, number]);
  // a weekly cost also shows its month, counted as 4 weeks
  return rec === 'Weekly' ? [['Per month', amt * 4], ...shorter] : shorter;
}
// whole rupees for big amounts, paise below ₹100, and below ₹1 enough decimals to show 2–3 real digits (per-second costs)
const fmAmt = (v: number) => (v <= 0 ? money(0) : v < 1 ? moneyFine(v, Math.max(3, 2 - Math.floor(Math.log10(v)))) : v < 100 ? moneyFine(v) : money(Math.round(v)));
const CostBreakdown = ({ b }: { b: any }) => {
  const scope = useScope();
  const { S } = useStore();
  const payType = budgetPayType(b);
  const amount = payType === 'Free' ? 0 : payType === 'EMI' ? (budgetEmiAmount(b) || +b.lim || 0) : (+b.lim || 0);
  const rows = costBreakdown(b, amount, Number(S.budSplit?.workingHours?.[scope]), Number(S.budSplit?.workingDays?.[scope]));
  return rows.length ? (
    <div className="cbd" title={`${money(amount)} ${String(payType === 'EMI' && (!b.rec || b.rec === 'One-time') ? 'monthly EMI' : b.rec || 'Monthly').toLowerCase()}, broken down`}>
      {rows.map(([l, v]) => <span key={l}><small>{l.replace('Per ', '')}</small>{fmAmt(v)}</span>)}
    </div>
  ) : null;
};

// Budget › Analytics filters: [key, label, value of a budget]
const BUD_FILTERS: [string, string, (b: any, list: (k: string) => any[]) => string][] = [
  ['payType', '💳 Payment type', (b) => budgetPayType(b)],
  ['rec', '🔁 Buying frequency', (b) => (budgetPayType(b) === 'Free' ? 'Free' : b.rec || 'Monthly')],
  ['ctype', '📐 Fixed / variable', (b) => b.ctype || 'Not set'],
  ['cat', '🏷️ Category', (b, list) => (b.cat ? catLabel(list(FIN_CATS_KEY), topCat(b.cat)) : 'Not set')],
  ['nw', '⚖️ Need / want', (b) => b.nw || 'Not set'],
  ['kind', '📦 Service / goods', (b) => b.kind || 'Not set'],
  ['area', '🧩 Area', (b) => b.area || 'Not set'],
  ['cdir', '🧭 Direct / indirect', (b) => b.cdir || 'Not set'],
  ['stock', '📦 Stock', (b) => (b.stock ? 'In stock' : 'Out of stock')],
];

const EMPTY_BUDGET_FILTERS: Record<string, string> = {};

function BudgetAnalytics({ budgets: every, biz }: { budgets: any[]; biz: string }) {
  const { list } = useStore();
  const scope = useScope();
  const [chart, setChart] = useChartMode('budget', 'pie');
  // narrow every chart to the budgets you pick (a filter shows only when its budgets differ)
  const all = biz === '*';
  const [flt, setFlt] = useLocalPreference(`lifemgr-budget-analytics-filters:${scope}:${biz}`, EMPTY_BUDGET_FILTERS);
  const budgets = every.filter((b) => BUD_FILTERS.every(([k, , val]) => !flt[k] || val(b, list) === flt[k]));
  const choices = BUD_FILTERS.map(([k, l, val]) => [k, l, [...new Set(every.map((b) => val(b, list)))].sort()] as const).filter(([k, , o]) => o.length > 1 || flt[k]);
  const total = budgets.reduce((a, b) => a + (+b.lim || 0), 0);
  const services = budgets.filter((b) => serviceMode(b));
  const serviceTotal = services.reduce((sum, b) => sum + (+b.lim || 0), 0);
  const byBrand: Record<string, number> = {};
  budgets.forEach((b) => {
    const brands = [...new Set([].concat(b.brands || []).map((m: any) => String(m).trim()).filter(Boolean))];
    (brands.length ? brands : ['No brand']).forEach((x) => { byBrand[x] = (byBrand[x] || 0) + (+b.lim || 0) / (brands.length || 1); });
  });
  const byMerchant: Record<string, number> = {};
  budgets.forEach((budget) => {
    const merchants = [...new Set([].concat(budget.merch || []).map((m: any) => String(m).trim()).filter(Boolean))];
    const allocated = (+budget.lim || 0) / (merchants.length || 1);
    (merchants.length ? merchants : [budget.direct ? 'The brand (direct)' : 'Not set']).forEach((merchant) => {
      byMerchant[merchant] = (byMerchant[merchant] || 0) + allocated;
    });
  });
  return (
    <>
      {choices.length ? (
        <div className="bud-flt" role="search" aria-label="Filter budgets">
          {choices.map(([k, l, o]) => (
            <label key={k}>{l}
              <select data-cost-type={k === 'ctype' ? '' : undefined} value={flt[k] || ''} className={flt[k] ? 'set' : ''} onChange={(e) => setFlt({ ...flt, [k]: e.target.value })}>
                <option value="">All</option>
                {o.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            </label>
          ))}
          <span className="mu bud-flt-n">{budgets.length} of {every.length} budgets · {money(total)}</span>
          {Object.values(flt).some(Boolean) ? <button type="button" className="fclear" onClick={() => setFlt({})}>✕ Clear filters</button> : null}
        </div>
      ) : null}
      <div className="an-bar" style={{ justifyContent: 'flex-end', marginBottom: 12 }}>
        <span className="mu" style={{ fontSize: 13 }}>Show charts as</span>
        <ChartModeToggle mode={chart} setMode={setChart} />
      </div>
      {!budgets.length ? <Empty>No budgets match these filters.</Empty> : null}
      <div className="an-grid">
        {/* All: budgeted for personal life vs each business */}
        {all && scope === 'all' ? <BudgetBreakdown title="👥 Personal vs work" mode={chart} rows={budgetGroups(budgets, (b) => (bizIds(b).length ? list('biz').find((x: any) => String(x.id) === bizIds(b)[0])?.name || 'Work' : 'Personal'))} total={total} /> : null}
        <BudgetBreakdown title="📐 Fixed vs variable" mode={chart} rows={budgetGroups(budgets, (b) => b.ctype || 'Not set')} total={total} />
        {scope !== 'life' ? <BudgetBreakdown title="🧭 Direct vs indirect" mode={chart} rows={budgetGroups(budgets, (b) => b.cdir || 'Not set')} total={total} /> : null}
        <BudgetBreakdown title="♻️ By usage recurring" mode={chart} rows={budgetGroups(budgets, (b) => b.use || 'Same as payment')} total={total} />
        <BudgetBreakdown title="📦 In stock vs out of stock" mode={chart} rows={budgetGroups(budgets, (b) => (b.stock ? 'In stock' : 'Out of stock'))} total={total} />
        <BudgetBreakdown title="💳 By payment type" mode={chart} rows={budgetGroups(budgets, (b) => budgetPayType(b))} total={total} />
        <BudgetBreakdown title="🧾 By budget type" mode={chart} rows={budgetGroups(budgets, (b) => b.budgetType || 'Expense')} total={total} />
        <BudgetBreakdown title="🔁 By payment recurring" mode={chart} rows={budgetGroups(budgets, (b) => (budgetPayType(b) === 'Free' ? 'Free' : b.rec || 'Monthly'))} total={total} />
        <BudgetBreakdown title="🏷️ By category" mode={chart} rows={budgetGroups(budgets, (b) => b.cat ? catLabel(list(FIN_CATS_KEY), topCat(b.cat)) : 'Not set')} total={total} />
        <BudgetBreakdown title="🧩 By area" mode={chart} rows={budgetGroups(budgets, (b) => b.area || 'Not set')} total={total} />
        <BudgetBreakdown title="🔖 By tag" mode={chart} rows={budgetGroups(budgets, tagLabels, true)} total={total} />
        <div>
          <BudgetBreakdown title="🌐 Online vs offline services" mode={chart} rows={budgetGroups(services, (b) => serviceMode(b)!)} total={serviceTotal} />
          <p className="mu" style={{ fontSize: 12 }}>Budgets marked Service, grouped by online/offline tags. Total: {money(serviceTotal)}.</p>
        </div>
        <BudgetBreakdown title="📦 Service / Goods" mode={chart} rows={budgetGroups(budgets, (b) => b.kind || 'Not set')} total={total} />
        <BudgetBreakdown title="🏪 By where you buy" mode={chart} rows={budgetGroups(budgets, (b) => [].concat(b.merch || []).map((m: any) => String(m).trim()).filter(Boolean), true)} total={total} />
        <BudgetBreakdown title="🏷️ By brand" mode={chart} rows={budgetGroups(budgets, (b) => [].concat(b.brands || []).map((m: any) => String(m).trim()).filter(Boolean), true)} total={total} />
      </div>
      <p className="mu" style={{ fontSize: 12 }}>Charts show budgeted amounts (not spending). Budgets with several places to buy or brands are split evenly across them.</p>
      <FixedAssets budgets={budgets} />
    </>
  );
}

/**
 * Whether a budget falls on `d` (today by default): every day for Daily; on its days for Weekly; on its date for Monthly,
 * Quarterly (in Jan, Apr, Jul and Oct) and Yearly (in its month). A date past the month's end (e.g. 31 in June) falls on its last day.
 */
export function buyToday(b: any, d = new Date()) {
  if (budgetPayType(b) === 'Free') return false;
  const date = d.getDate(), last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  const onDate = () => { const m = Math.round(+b.mday || 0); return m >= 1 && Math.min(m, last) === date; };
  switch (b.rec) {
    case 'Daily': return true;
    case 'Weekly': return [].concat(b.days || []).includes(DAYS[(d.getDay() + 6) % 7] as never);
    case 'Monthly': return onDate();
    case 'Quarterly': return d.getMonth() % 3 === 0 && onDate();
    case 'Yearly': return MONTH_NAMES.indexOf(b.ymon) === d.getMonth() && onDate();
    default: return false;
  }
}

/** What a budget costs on one of its days: a weekly one's amount is spread over its days (3 × ₹50 on Mon, Tue, Thu → ₹50 a day). */
export const amountPerDay = (b: any) => {
  const payType = budgetPayType(b);
  if (payType === 'Free') return 0;
  const amt = payType === 'EMI' ? (budgetEmiAmount(b) || +b.lim || 0) : (+b.lim || 0);
  const n = b.rec === 'Weekly' ? [].concat(b.days || []).length : 0;
  return amt / (n > 1 ? n : 1);
};

/** When a monthly / quarterly / yearly budget falls: " (on the 5th)", " (on 12 Mar)"; '' when not set. */
const budgetWhen = (b: any) => {
  const d = Math.round(+b.mday || 0);
  if (!['Monthly', 'Quarterly', 'Yearly'].includes(b.rec) || d < 1 || d > 31) return b.rec === 'Yearly' && b.ymon ? ` (in ${String(b.ymon).slice(0, 3)})` : '';
  const th = d % 10 === 1 && d !== 11 ? 'st' : d % 10 === 2 && d !== 12 ? 'nd' : d % 10 === 3 && d !== 13 ? 'rd' : 'th';
  return b.rec === 'Yearly' && b.ymon ? ` (on ${d} ${String(b.ymon).slice(0, 3)})` : ` (on the ${d}${th}${b.rec === 'Quarterly' ? ' of each quarter' : ''})`;
};

/** 👥 A business's active customers: what its variable costs are worked out from. */
export function CustomerBar({ value, variable, onSave }: { value: number; variable: number; onSave: (n: number) => void }) {
  const [v, setV] = useState(String(value || ''));
  const save = () => { const n = Math.max(0, Math.round(+v || 0)); if (n !== value) onSave(n); };
  return (
    <div className="cust-bar">
      <label>👥 Active customers<input type="number" min="0" inputMode="numeric" value={v} placeholder="0" onChange={(e) => setV(e.target.value)} onBlur={save} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} /></label>
      <small className="mu">{value ? `${variable} variable cost${variable === 1 ? '' : 's'} = qty × price × ${value}` : `Enter this to total your ${variable} variable cost${variable === 1 ? '' : 's'}: qty × price × customers`}</small>
    </div>
  );
}

export const budgetInTab = (r: any, biz: string | undefined, scope: string) => {
  if (biz === '*') return true;
  if (biz) return inBiz(r, biz);
  if (scope === 'work') return r.share === 'Work' || r.share === 'Both' || !!bizIds(r).length;
  return (!bizIds(r).length && r.share !== 'Work') || r.share === 'Both';
};

function MonthlyBudgetSheet({ rows, budgets, expenses, bought, edit }: {
  rows: any[];
  budgets: any[];
  expenses: any[];
  bought: (row: any) => ReactNode;
  edit?: (row: any) => void;
}) {
  const [month, setMonth] = useState(cm);
  const spentByBudget = new Map<string, number>();
  for (const expense of expenses) {
    if (ym(expense.date) !== month) continue;
    const budget = budgetOf(expense, budgets);
    if (!budget) continue;
    const id = String(budget.id);
    spentByBudget.set(id, (spentByBudget.get(id) || 0) + (+expense.amt || 0));
  }
  const sheet = rows.map((budget) => ({
    budget,
    planned: monthlyCost(budget, expenses),
    spent: spentByBudget.get(String(budget.id)) || 0,
  }));
  const planned = sheet.reduce((sum, row) => sum + row.planned, 0);
  const spent = sheet.reduce((sum, row) => sum + row.spent, 0);
  return (
    <>
      <div className="lbar">
        <label>Month <input aria-label="Budget month" type="month" value={month} onChange={(e) => { if (e.target.value) setMonth(e.target.value); }} /></label>
      </div>
      <p className="mu">Monthly planned amounts are based on your current recurring and EMI budgets. Spending comes from expenses linked to those items in the selected month.</p>
      <div className="tw">
        <table aria-label="Monthly budget sheet">
          <thead><tr>{['Budget item', 'Payment recurring', 'Planned per month', 'Spent this month', 'Remaining'].map((column) => <th scope="col" key={column}>{column}</th>)}</tr></thead>
          <tbody>{sheet.map(({ budget, planned, spent }) => {
            const payType = budgetPayType(budget);
            const recLabel = payType === 'Free' ? 'Free' : payType === 'EMI' ? `EMI (${budget.rec && budget.rec !== 'One-time' ? budget.rec : 'Monthly'})` : (budget.rec || 'Monthly');
            return (
              <tr key={budget.id}>
                <th scope="row">{edit ? (
                  <button type="button" className="lk" title="Edit budget item" onClick={() => edit(budget)}>{budget.name || 'Untitled budget item'}</button>
                ) : budget.name || 'Untitled budget item'}{bought(budget)}</th>
                <td>{recLabel}</td>
                <td>{moneyFine(planned)}</td>
                <td>{moneyFine(spent)}</td>
                <td>{moneyFine(planned - spent)}</td>
              </tr>
            );
          })}</tbody>
          <tfoot><tr><th scope="row" colSpan={2}>Total</th><td>{moneyFine(planned)}</td><td>{moneyFine(spent)}</td><td>{moneyFine(planned - spent)}</td></tr></tfoot>
        </table>
      </div>
    </>
  );
}

export function Budget({ editorOnly = false, controller }: { editorOnly?: boolean; controller?: (api: { edit: (row: any) => void }) => void } = {}) {
  const { S, list, patch: storePatch, add, setKey, readOnly } = useStore();
  const patch = (k: string, id: any, changes: any) => {
    const before = k === 'bud' ? list('bud').find((r: any) => r.id === id) : null;
    const synced = before && ('cat' in changes || 'area' in changes)
      ? budgetAreaChanges(list, { ...before, ...changes }, 'area' in changes ? 'area' : 'cat') : {};
    storePatch(k, id, { ...changes, ...synced });
  };
  const scope = useScope();
  const buds = list('bud'), exps = list('exp');
  const boughtIds = useMemo(() => {
    const ids = new Set<string>();
    exps.forEach((expense) => {
      const budget = budgetOf(expense, buds);
      if (budget) ids.add(String(budget.id));
    });
    return ids;
  }, [buds, exps]);
  const bought = (row: any) => boughtIds.has(String(row.id)) ? previouslyBoughtBadge : null;
  const netWeightSuffix = (row: any) => {
    const weight = netWeightText(row);
    return weight ? ` (${weight})` : '';
  };
  const [openBudgetId, setOpenBudgetId] = useState<string | null>(null);
  const [editBudget, setEditBudget] = useState<((row: any) => void) | null>(null);
  const openBudget = (row: any, edit?: (row: any) => void) => { setOpenBudgetId(String(row.id)); setEditBudget(() => edit || null); };
  const openBudgetItem = buds.find((b: any) => String(b.id) === openBudgetId);
  const withBudgetLifeArea = (r: any, before?: any) => {
    const changed = before && r.area !== before.area && r.cat === before.cat ? 'area' : r.cat ? 'cat' : 'area';
    const changes = budgetAreaChanges(list, r, changed);
    if (!Object.keys(changes).length) return r;
    storePatch('bud', r.id, { ...changes, edited: new Date().toISOString() });
    return { ...r, ...changes };
  };
  useEffect(() => {
    if (editorOnly) return;
    list('bud').forEach((b: any) => {
      if (!b.area || !b.cat) {
        const changes = budgetAreaChanges(list, b, b.cat ? 'cat' : 'area');
        if (Object.keys(changes).length) storePatch('bud', b.id, { ...changes, edited: new Date().toISOString() });
      }
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const fillBudgetHindi = async (r: any, before?: any) => {
    const name = String(r?.name || '').trim();
    if (!name) return;
    const changed = !!before && before.name !== r.name;
    if (String(r.hi || '').trim() && !changed) return;
    const { translate } = await import('@/lib/translate');
    const hi = await translate(name, 'hi');
    if (hi) patch('bud', r.id, { hi });
  };
  useEffect(() => {
    if (editorOnly) return;
    let stop = false;
    (async () => {
      const todo = list('bud').filter((b: any) => !String(b.hi || '').trim() && String(b.name || '').trim()).slice(0, 20);
      for (const b of todo) {
        if (stop) return;
        await fillBudgetHindi(b);
      }
    })().catch(() => {});
    return () => { stop = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // keep the vendor list in step with merchants used on budgets, like expenses: a new name is added to Vendors
  const addVendors = (rows: any[]) => {
    const have = new Set(list('ven').map((v: any) => String(v.name || '').trim().toLowerCase()));
    let n = 0;
    rows.forEach((r) => [...[].concat(r.brands || []), ...[].concat(r.merch || [])].forEach((m: any) => {
      const name = String(m).trim();
      if (!name || have.has(name.toLowerCase())) return;
      have.add(name.toLowerCase());
      add('ven', { id: Date.now() + ++n, name, logo: null, vcat: r.cat || '', web: '', phone: '', addr: '', notes: '', created: new Date().toISOString() });
    }));
  };
  // merchants on budgets saved before this was added
  useEffect(() => { if (!editorOnly) addVendors(buds); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // a budget linked to software shares its stock status with that software and the software's other budgets
  const syncStock = (r: any) => {
    if (!r.sw) return;
    const sw = list('sw').find((x: any) => String(x.id) === String(r.sw));
    // in stock ticks every platform it's on; out of stock unticks them
    if (sw && !!sw.stock !== !!r.stock) { const plats: string[] = [].concat(sw.plat || []); patch('sw', sw.id, { stock: !!r.stock, dlm: !!r.stock && plats.includes('Mobile application'), dld: !!r.stock && plats.includes('Desktop application') }); }
    buds.filter((b: any) => b.id !== r.id && String(b.sw) === String(r.sw) && !!b.stock !== !!r.stock).forEach((b: any) => patch('bud', b.id, stockAs(b, !!r.stock)));
  };
  const usage = (b: any) => {
    const s = budgetSpent(b, exps, buds), p = b.lim ? (s / b.lim) * 100 : 0;
    return { s, p, cls: p > 100 ? 'o' : p > 80 ? 'w' : '', label: budgetPeriod(b)[1] };
  };
  // the bags this budget item is packed in (a bag's What's inside links "bud:<id>")
  const bagOf = (b: any) => list('bag').find((g: any) => g.bud && String(g.bud) === String(b.id));
  const inBags = (b: any) => list('bag').filter((g: any) => [].concat(g.inside || []).includes(`bud:${b.id}` as never));
  // a budget linked to a habit repeats like it (its days, and Qty = times per period)
  // …and the two share a life area and photo: the one saved last passes its own to the other (each keeps its own copy of the photo)
  // "Make it a habit also?": ticked, the budget gets (or keeps) its habit and passes it its repeat, days, life area, photo and
  // cost each time; unticked, they're unlinked (both kept). Its Qty becomes the times per period (e.g. 3 for Sun, Wed, Fri).
  const habSync = async (r: any) => {
    const h = r.hab ? list('hab').find((x: any) => String(x.id) === String(r.hab)) : null;
    const now = new Date().toISOString();
    if (!r.isHab) {
      if (h) patch('hab', h.id, { isBud: false });
      if (r.hab) patch('bud', r.id, { hab: '' });
      return;
    }
    const id = h ? h.id : Date.now() + 3;
    const photo = await copyAtt(r.photo, `hab-${id}-photo`, h?.photo);
    if (h) patch('hab', h.id, { ...habitFromBudget(r, h), photo, edited: now });
    else add('hab', { id, name: r.name || 'Untitled', log: {}, created: now, ...habitFromBudget(r), photo });
    patch('bud', r.id, { hab: id, ...(habBudgetPatch(r, { name: r.name, ...habitFromBudget(r, h) }) || {}) });
  };
  // 🔗 Same item as: a personal and a work budget for one thing (e.g. Phone recharge) share these details
  const TWIN_KEYS = ['name', 'photo', 'sw', 'payType', 'emiTotal', 'emiAmount', 'rec', 'use', 'useDays', 'days', 'ymon', 'mday', 'nw', 'kind', 'material', 'color', 'season', 'ideal', 'min', 'cur', 'merch'];
  // the minimum (cheapest) ~ ideal (best product) price, e.g. ₹349 ~ ₹429
  // the version picked at each price, where one is named
  // its name and 🔗 its link (a product page), either or both
  const versions = (r: any): [string, string, any, string][] => (budgetPayType(r) === 'Free' ? [] : ([['🎯 Ideal', r.idealName, r.ideal, r.idealUrl], ['🛒 Current', r.curName, r.cur, r.curUrl], ['🔻 Minimum', r.minName, r.min, r.minUrl]] as [string, string, any, string][]).filter(([, n, , u]) => String(n || '').trim() || String(u || '').trim()));
  const versionText = (n: string, u: string) => <>{String(n || '').trim() ? <LinkText text={n} /> : null}{String(u || '').trim() ? <>{String(n || '').trim() ? ' ' : null}<a href={String(u).trim()} target="_blank" rel="noopener noreferrer" title={String(u).trim()} onClick={(e) => e.stopPropagation()}>{String(n || '').trim() ? '🔗' : '🔗 Link'}</a></> : null}</>;
  const priceRange = (r: any) => (budgetPayType(r) === 'Free' ? '' : [+r.min, +r.ideal].filter(Boolean).map(money).filter((v, i, a) => a.indexOf(v) === i).join(' ~ '));
  const twinRoot = (r: any) => String(r.twin && String(r.twin) !== String(r.id) ? r.twin : r.id);
  const twinsOf = (r: any) => list('bud').filter((x: any) => x.id !== r.id && (twinRoot(x) === twinRoot(r) || String(x.id) === twinRoot(r)));
  const twinSync = async (before: any, r: any) => {
    // a link to an item that's itself linked points at the first one of the pair
    const src = r.twin ? list('bud').find((x: any) => String(x.id) === String(r.twin)) : null;
    if (r.twin && src?.twin && String(src.twin) !== String(r.id)) { patch('bud', r.id, { twin: src.twin }); r = { ...r, twin: src.twin }; }
    if (!r.twin && !twinsOf(r).length) return;
    const shared = (from: any) => Object.fromEntries(TWIN_KEYS.map((k) => [k, from[k] ?? '']));
    const total = (x: any, s: any) => {
      if (budgetPayType(s) === 'Free') return { lim: 0 };
      if (+x.qty && budPrice(s)) return { lim: String(+x.qty * budPrice(s)) };
      const emiSum = budgetEmiTotalAmount(s);
      return emiSum ? { lim: String(emiSum) } : {};
    };
    // just linked (or moved to another item): it takes that item's details; otherwise its details go to the others
    const joined = r.twin && String(r.twin) !== String(before?.twin || '');
    const from = joined ? list('bud').find((x: any) => String(x.id) === twinRoot(r)) : r;
    if (!from) return;
    const s = shared(from);
    for (const x of joined ? [r] : twinsOf(r)) {
      patch('bud', x.id, { ...s, ...total(x, s), photo: await copyAtt(from.photo, `bud-${x.id}-photo`, x.photo) });
    }
  };
  // an item for Both: its total covers the personal and the work quantity
  // 👥 the active customers of the businesses an item is for
  const customersOf = (r: any) => bizIds(r).reduce((n, id) => n + (+list('biz').find((b: any) => String(b.id) === id)?.customers || 0), 0);
  // a new number re-totals that business's variable costs, all at once
  const setCustomers = (id: string, n: number) => {
    const bizs = list('biz').map((b: any) => (String(b.id) === id ? { ...b, customers: n } : b));
    const count = (r: any) => bizIds(r).reduce((t, x) => t + (+bizs.find((b: any) => String(b.id) === x)?.customers || 0), 0);
    setKey('biz', bizs);
    setKey('bud', list('bud').map((r: any) => { if (!inBiz(r, id)) return r; const lim = variableLim(r, count(r)); return lim === null || lim === +r.lim ? r : { ...r, lim }; }));
  };
  // what it comes to at the current price: for all its quantity, and customers on a variable cost
  const totalCurrent = (r: any) => {
    const payType = budgetPayType(r);
    if (payType === 'Free') return 0;
    if (budPrice(r)) return variableLim(r, customersOf(r)) ?? bothLim(r) ?? (+r.qty || 1) * budPrice(r);
    return payType === 'EMI' ? budgetEmiTotalAmount(r) : 0;
  };
  const currentCostRates = new WeakMap<object, Map<string, number>>();
  const currentCostColumns = BUDGET_COST_COLUMNS.map((label) => ({
    l: label,
    cell: (b: any) => {
      const payType = budgetPayType(b);
      if (payType === 'Free') return null;
      const base = payType === 'EMI' ? budgetEmiAmount(b) : (+b.cur ? totalCurrent(b) : 0);
      if (!base) return null;
      let rates = currentCostRates.get(b);
      if (!rates) {
        rates = new Map(costBreakdown(b, base, Number(S.budSplit?.workingHours?.[scope]), Number(S.budSplit?.workingDays?.[scope])));
        currentCostRates.set(b, rates);
      }
      const amount = rates.get(label);
      return amount === undefined ? null : <span title={`${label} at current price`}>{fmAmt(amount)}</span>;
    },
  }));
  const bothTotal = (r: any) => {
    const lim = variableLim(r, customersOf(r)) ?? bothLim(r);
    if (lim !== null && lim !== +r.lim) patch('bud', r.id, { lim });
  };
  // items saved with no current price had no total: it's now worked out from halfway between their minimum and ideal (or EMI plan)
  useEffect(() => {
    if (editorOnly) return;
    list('bud').forEach((r: any) => {
      if (budgetPayType(r) === 'Free') return;
      if (+r.cur || +r.lim) return;
      const lim = budPrice(r)
        ? (variableLim(r, customersOf(r)) ?? bothLim(r) ?? Math.round((+r.qty || 1) * budPrice(r) * 100) / 100)
        : budgetEmiTotalAmount(r);
      if (lim) patch('bud', r.id, { lim });
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const habGoneFor = (r: any) => { if (r.hab) patch('hab', r.hab, { isBud: false }); };
  // pairs linked before the question existed open with it ticked
  // (and budgets marked for a business before "Related to" existed open as Work, so editing keeps their business)
  const prepBud = (r: any) => {
    let x = r.hab && r.isHab === undefined ? { ...r, isHab: true } : r;
    if (x.varOf && !x.varType) {
      const color = [].concat(x.color || []).map(String).find(Boolean);
      const material = [].concat(x.material || []).map(String).find(Boolean);
      const size = ['dimL', 'dimW', 'dimH'].map((n) => x[n]).filter((v) => v !== undefined && v !== null && v !== '').join(' × ');
      if (color) x = { ...x, varType: 'Color', varValue: color };
      else if (material) x = { ...x, varType: 'Material', varValue: material };
      else if (size) x = { ...x, varType: 'Size', varValue: `${size}${x.dimU ? ` ${x.dimU}` : ''}` };
    }
    if (!x.payType) x = { ...x, payType: budgetPayType(x) };
    if (bizIds(x).length && !x.share) x = { ...x, share: 'Work' };
    // Bags saved before Budget had a parent field already record membership in What's inside.
    if (!x.inBag) {
      const parent = list('bag').find((g: any) => [].concat(g.inside || []).includes(`bud:${x.id}`));
      if (parent) x = { ...x, inBag: String(parent.id) };
    }
    // a storage's contents and place are the ones in Lists › Bags
    const g = bagOf(x);
    if (g) x = { ...x, isBag: true, inside: [].concat(g.inside || []), bagKept: g.kept || '' };
    // saved before stock was a count: what it has (all of it when it was in stock)
    if (x.have === undefined || x.have === null || x.have === '') x = { ...x, have: budHave(x) };
    // saved before brands were asked per version: its brands show as the current version's
    const old = [].concat(x.brands || []).map(String).filter(Boolean);
    if (old.length && !budgetBrands(x).length) x = { ...x, curBrand: old };
    return { ...x, ...budgetAreaChanges(list, x, x.cat ? 'cat' : 'area') };
  };
  // 👜 "Is it a storage?": ticked, the item is also a storage in Lists › Bags (made the first time), with its name, photo,
  // place and what's inside; unticked, the two are unlinked (the storage stays)
  const bagSync = async (r: any) => {
    const g = bagOf(r), now = new Date().toISOString();
    if (!r.isBag) { if (g) patch('bag', g.id, { bud: '', edited: now }); return; }
    const id = g ? g.id : Date.now() + 5;
    const photo = await copyAtt(r.photo, `bag-${id}-photo`, g?.photo);
    // an item can't be kept inside itself
    const inside = [].concat(r.inside || []).filter((x: string) => x !== `bud:${r.id}`);
    const same = { name: r.name || 'Untitled storage', inside, kept: r.bagKept || '', photo, ...(r.color && !g?.color ? { color: [].concat(r.color).join(', ') } : {}) };
    if (g) patch('bag', g.id, { ...same, edited: now });
    else add('bag', { id, btype: 'Storage box', ...same, bud: r.id, created: now });
  };
  // A budget item has one parent bag; keep that link reflected in Bags › What's inside.
  const syncBagParent = (r: any) => {
    const key = `bud:${r.id}`, parent = String(r.inBag || ''), now = new Date().toISOString();
    list('bag').forEach((g: any) => {
      const existing = [].concat(g.inside || []);
      const inside = existing.filter((x: string) => x !== key);
      if (String(g.id) === parent) inside.push(key);
      if (JSON.stringify(inside) !== JSON.stringify(existing)) patch('bag', g.id, { inside, edited: now });
    });
  };
  // 📍 a budget item's place and that place's What's here stay the same
  // 🏷️ Brands = the minimum, current and ideal versions' brands; an item with none of those set keeps the brands it had
  // 📦 in stock only when what you have covers the qty (a changed qty can make it short again)
  const stockFix = (r: any) => {
    const ch = haveStock(r, budHave(r));
    if (ch.have !== r.have || ch.stock !== r.stock) patch('bud', r.id, ch);
    return { ...r, ...ch };
  };
  const brandSync = (before: any, r: any) => {
    const per = budgetBrands(r);
    const brands = per.length ? per : [].concat(before?.brands || []).map(String);
    if (JSON.stringify(brands) !== JSON.stringify(r.brands)) patch('bud', r.id, { brands });
    return { ...r, brands };
  };
  const placeSync = (before: any, after: any) => fromBudgetPlace(before, after, list('plc')).forEach(([id, items]) => patch('plc', id, { items }));
  // 🎨 Update shared details while preserving each variation's sizing.
  const varSync = (item: any, seen = new Set<string>()) => {
    if (seen.has(String(item.id))) return;
    seen.add(String(item.id));
    list('bud').filter((v: any) => String(v.varOf || '') === String(item.id)).forEach((v: any) => {
      const same = {
        ...Object.fromEntries(BUD_VAR_LOCK.map((n) => [n, item[n] ?? ''])),
        buyPrice: variationBuyPrice(v, item),
        basePrice: variationBasePrice(v, item),
      };
      const next = { ...v, ...same };
      if (Object.entries(same).some(([n, value]) => JSON.stringify(v[n] ?? '') !== JSON.stringify(value))) patch('bud', v.id, { ...same, edited: new Date().toISOString() });
      varSync(next, seen);
    });
  };
  const bagGone = (r: any) => { const g = bagOf(r); if (g) patch('bag', g.id, { bud: '' }); };
  // a merchant's logo, from Vendors
  const venLogo = (m: string) => list('ven').find((v: any) => String(v.name || '').trim().toLowerCase() === String(m).trim().toLowerCase())?.logo;
  const card = (b: any) => {
    const u = usage(b);
    const payType = budgetPayType(b);
    const emi = budgetEmi(b, exps);
    const limit = payType === 'Free' ? 0 : (+b.lim || budgetEmiTotalAmount(b));
    // the budget's own photo, else the logo of the software it's linked to
    const sw = b.sw ? list('sw').find((x: any) => String(x.id) === String(b.sw)) : null;
    const pic = b.photo || sw?.photo;
    const scopes = bizIds(b);
    const catList = b.share === 'Both' ? bothCats(list, scopes) : b.share === 'Work' ? bizCatList(list, scopes) : list(FIN_CATS_KEY);
    const when = `${b.rec || 'Monthly'}${b.rec === 'Weekly' && [].concat(b.days || []).length ? ` (${[].concat(b.days).map((d: string) => d.slice(0, 3)).join(', ')})` : ''}${budgetWhen(b)}`;
    const facts: [string, ReactNode][] = [
      ...(payType === 'EMI' && +b.emiDownPayment > 0 ? [['💰 Down payment paid', moneyFine(b.emiDownPayment)] as [string, ReactNode]] : []),
      ...(emi ? [['💳 EMIs left', `${emi.left} of ${emi.total}${+b.emiAmount > 0 ? ` · ${moneyFine(b.emiAmount)} per EMI` : ''}`] as [string, ReactNode]] : []),
      ...versions(b).map(([l, n, v, u]): [string, ReactNode] => [l, <>{versionText(n, u)}{+v ? ` · ${money(v)}` : ''}</>]),
      ...(priceRange(b) ? [['💰 Total price range', priceRange({ min: (+b.qty || 1) * +b.min, ideal: (+b.qty || 1) * +b.ideal })] as [string, ReactNode]] : []),
      ...(b.conId ? [['👤 Contact', list('con').find((c: any) => String(c.id) === String(b.conId))?.name || '—'] as [string, ReactNode]] : []),
      ...(b.plc ? [['📍 Place', placeTitle(list, b.plc) || '—'] as [string, ReactNode]] : []),
      ...(sizeText(b) ? [['📐 Size', sizeText(b)] as [string, ReactNode]] : []),
      ...(b.baseUnit ? [['📏 Base unit', unitText(b.baseQty, b.baseUnit)] as [string, ReactNode]] : []),
      // 📏 one base unit's price (base unit value of baseUnit, e.g. 100 g, converted from current price per purchase unit)
      ...(budgetBaseUnitPrice(b) !== null ? [['📏 Base unit price', <>{money(budgetBaseUnitPrice(b))} <small className="mu">for {unitText(b.baseQty, b.baseUnit)}</small></>] as [string, ReactNode]] : []),
      // ⚖️ per single base unit from purchase unit conversion (kg → g etc.) and yield, at full precision (up to 6 decimals)
      ...(budgetUnitPriceText(b) ? [['⚖️ Price per base unit', budgetUnitPriceText(b)] as [string, ReactNode]] : []),
      ...(b.buyUnit ? [['🛒 Purchase unit', buyUnitText(b)] as [string, ReactNode]] : []),
      // 🧾 one purchase unit's price: purchase unit value × current price
      ...(payType !== 'Free' && +b.buyQty && +b.cur ? [['🧾 Purchase price', <>{money(+b.buyQty * +b.cur)} <small className="mu">{+b.buyQty} × {money(+b.cur)}{b.buyUnit ? ` a ${b.buyUnit}` : ''}</small></>] as [string, ReactNode]] : []),
      ...(+b.qty > 1 || (b.share === 'Both' && +b.qtyWork) ? [['🔢 Qty', b.share === 'Both' && +b.qtyWork ? `👤 ${+b.qty || 0} + 💼 ${+b.qtyWork}` : b.qty] as [string, ReactNode]] : []),
      ...(variableLim(b, customersOf(b)) !== null ? [['👥 Per customer', money(budPrice(b) * (b.share === 'Both' && +b.qtyWork ? +b.qtyWork : +b.qty || 1))] as [string, ReactNode], ['👥 Active customers', customersOf(b)] as [string, ReactNode]] : []),
      ...(costPerUse(b) ? [[`♻️ Per use (${String(b.use).toLowerCase()})`, fmAmt(costPerUse(b))] as [string, ReactNode]] : []),
      ...(payType !== 'Free' && b.rec === 'Weekly' && [].concat(b.days || []).length > 1 && +b.lim ? [['🛒 Each day', money(amountPerDay(b))] as [string, ReactNode]] : []),
    ];
    return (
      <>
        {pic ? <AttImg att={pic} alt={b.name || b.cat} className="cph fit" /> : <div className="cph">🎯</div>}
        <div className="bc-head">
          <div className="bc-title">
            <h4>{b.name || b.cat}{netWeightSuffix(b)}<Look b={b} /></h4>
            <small className="mu">{b.share === 'Both' && b.catWork ? `👤 ${catLabel(catList, b.cat) || 'Unassigned'} · 💼 ${catLabel(catList, b.catWork)}` : catLabel(catList, b.cat) || 'Unassigned'}{b.area ? ` · ${b.area}` : ''}{b.area === 'Work' && workName(list, b.work) ? ` › ${workName(list, b.work)}` : ''}</small>
          </div>
        </div>
        <div className="bc-tags">
          {bought(b)}
          {b.important ? <span className="tag" title="Important">📌 Important</span> : null}
          {b.urgent ? <span className="tag" title="Urgent">🚨 Urgent</span> : null}
          {b.nw ? <span className={'tag nw-' + b.nw.toLowerCase()}>{b.nw}</span> : null}
          <span className="tag" data-pay-type={payType}>{payType === 'Free' ? '🆓 Free' : payType === 'EMI' ? '💳 EMI' : '💵 Cash'}</span>
          {payType !== 'Free' ? <span className="tag">{when}</span> : null}
          {b.ctype ? <span className="tag" data-cost-type={b.ctype}>{b.ctype}</span> : null}
          {b.cdir ? <span className="tag">{b.cdir}</span> : null}
          {b.kind ? <span className="tag">{b.kind}</span> : null}
          {b.gender ? <span className="tag" title="For which gender">{({ Male: '👨', Female: '👩', Unisex: '🚻', 'N/A': '➖', Other: '⚧' } as Record<string, string>)[b.gender] || '🚻'} {b.gender}</span> : null}
          {b.use ? <span className="tag">Used {String(b.use).toLowerCase()}</span> : null}
        </div>
        <div className="bc-money">
          {payType === 'Free' ? <b>Free</b> : limit ? <b>{money(limit)}</b> : <span className="mu">No amount set</span>}
          {u.s ? <small className="mu">{money(u.s)} spent {u.label}</small> : null}
        </div>
        {/* 👪 Car: what's ever been spent on it with its child items (Car washing, Dashcam…) */}
        {(() => {
          const fam = familySpent(b, exps, buds);
          const forItem = b.relOf ? buds.find((x: any) => String(x.id) === String(b.relOf)) : null;
          return <>
            {fam.related.length ? <div className="bc-line bc-rel">👪 <b>{money(fam.total)}</b> spent in all with its child items: {money(fam.own)} on itself, {fam.related.map((x) => `${x.b.name} ${money(x.s)}`).join(', ')}</div> : null}
            {forItem ? <div className="bc-line">👪 Parent: {forItem.name}</div> : null}
          </>;
        })()}
        {facts.length ? <dl className="bc-facts">{facts.map(([l, v]) => <div key={l}><dt>{l}</dt><dd>{v}</dd></div>)}</dl> : null}
        <CostBreakdown b={b} />
        {sw ? <div className="bc-line">💻 {sw.name} subscription</div> : null}
        {twinsOf(b).length ? <div className="bc-line">🔗 Also for {twinsOf(b).map((x: any) => (x.share === 'Work' || x.share === 'Both' ? bizIds(x).map((id) => list('biz').find((z: any) => String(z.id) === id)?.name).filter(Boolean).join(', ') || 'Work' : 'Personal')).join(', ')}</div> : null}
        {bagOf(b) ? <div className="bc-line">👜 Storage{bagOf(b).kept ? ` · ${bagOf(b).kept}` : ''}: {[].concat(bagOf(b).inside || []).length ? [].concat(bagOf(b).inside || []).map((key: string) => list('bud').find((x: any) => `bud:${x.id}` === key)?.name).filter(Boolean).join(', ') : <span className="mu">nothing inside yet</span>}</div> : null}
        {[].concat(b.docs || []).length ? <div className="bc-line">📄 {linkedItems(C.bud.f.find((x) => x.n === 'docs')!, b.docs, list).map((x) => x.name).join(', ')}</div> : null}
        {[].concat(b.brands || []).length || [].concat(b.merch || []).length || inBags(b).length || [].concat(b.tags || []).length ? (
          <div className="bc-tags">
            {[].concat(b.brands || []).map((m: string) => { const logo = venLogo(m); return <span key={'b' + m} className="tag withpic" title="Brand">{logo ? <AttImg att={logo} alt="" className="logo" /> : '🏷️ '}{m}</span>; })}
            {[].concat(b.merch || []).map((m: string) => { const logo = venLogo(m); return <span key={m} className="tag withpic">{logo ? <AttImg att={logo} alt="" className="logo" /> : '🏪 '}{m}</span>; })}
            {inBags(b).map((g: any) => <span key={g.id} className="tag withpic" title="Kept in this bag">{g.photo ? <AttImg att={g.photo} alt="" className="logo" /> : `${g.icon || '👜'} `}{g.name}{g.kept ? ` · ${g.kept}` : ''}</span>)}
            {[].concat(b.tags || []).map((t: string) => <span key={t} className="tag">#{t}</span>)}
          </div>
        ) : null}
        {b.notes ? <p className="bc-notes"><RichText text={b.notes} /></p> : null}
        <div className="bc-foot">
          <button type="button" className={'fclear bc-stock' + (b.stock ? ' in' : ' out')} title="How many you have: tap to change" onClick={() => { const ch = askHave(b); if (!ch) return; patch('bud', b.id, { ...ch, edited: new Date().toISOString() }); syncStock({ ...b, ...ch }); }}>{b.stock ? '🟢 In stock' : '🔴 Out of stock'} · {stockText(b)}</button>
        </div>
      </>
    );
  };
  // the budget list; Buy ASAP is the same list, only budgets that are Important, Urgent and out of stock (added ones start that way)
  // 👜 filter by the bag an item is kept in ('' all, '-' not in a bag); bags link their items, so it sits beside the list's own filters
  const [savedBag, setBagF] = useLocalPreference(editorOnly ? undefined : `lifemgr-budget-bag-filter:${scope}`, '');
  const bags = list('bag');
  const bagF = savedBag === '-' || bags.some((bag: any) => String(bag.id) === savedBag) ? savedBag : '';
  const bagOk = (r: any) => !bagF || (bagF === '-' ? !inBags(r).length : inBags(r).some((g: any) => String(g.id) === bagF));
  const bagBar = bags.length ? (
    <div className="fbar">
      <select value={bagF} onChange={(e) => setBagF(e.target.value)} aria-label="Filter by bag" className={bagF ? 'set' : ''}>
        <option value="">👜 Bag: All</option>
        {bags.map((g: any) => <option key={g.id} value={String(g.id)}>{g.name || 'Untitled bag'}{g.kept ? ` · ${g.kept}` : ''}</option>)}
        <option value="-">Not in a bag</option>
      </select>
    </div>
  ) : null;
  // 📊 budget analytics for one scope ('*' all, '' personal, else a business)
  const budAnalytics = (biz: string) => {
    const sb = buds.filter((b: any) => !b.arch).filter(inScope(biz)).filter((b: any) => inTopScope(C.bud, b, scope));
    return (
        sb.length ? (
          <>
            <BudgetAnalytics budgets={sb} biz={biz} />
          </>
        ) : (
          <Empty>Add a budget first.</Empty>
        )
    );
  };
  // 🛒 Buy today: today's budgets against the money in the bank (fixed and recurring deposits left out, as they can't be spent today)
  const spendable = list('bank').filter((x: any) => !/deposit/i.test(String(x.atype || ''))).reduce((a: number, x: any) => a + (+x.bal || 0), 0);
  const activeBiz = tabBiz(list);
  const dueToday = buds.filter((b: any) => !b.arch && !bizIds(b).length && buyToday(b) && (budgetEmi(b, exps)?.left ?? 1) > 0).reduce((a: number, b: any) => a + amountPerDay(b), 0);
  const gap = spendable - dueToday;
  const todayMoney = (
    <div className={'card buyt ' + (gap < 0 ? 'short' : 'ok')} role="status">
      <b>{gap < 0 ? `⚠️ You're ${money(-gap)} short of money for today` : `✅ You've ${money(gap)} more than today needs`}</b>
      <span className="mu">🏦 In the bank {money(spendable)} · 🛒 Today's budgets {money(dueToday)}</span>
    </div>
  );
  // asap: Buy ASAP (important, urgent, out of stock); today: Buy today (falls on today)
  // biz: one business's budgets (its own tab), or '*' for everything (All); without it, personal ones only (the main, Buy ASAP and Buy today tabs)
  const inBudTab = (r: any, biz?: string) => budgetInTab(r, biz, scope);
  const importDestinations = (biz?: string) => {
    const work = activeBiz.map((business: any) => ({ biz: String(business.id), name: business.name || 'Work', share: 'Work' as const }));
    if (biz && biz !== '*') return work.filter((target) => target.biz === biz);
    const personal = { biz: '', name: 'Personal', share: 'Personal' as const };
    if (scope === 'work') return biz === '*' && work.length ? work : [{ biz: '', name: 'Work', share: 'Work' as const }];
    return biz === '*' && scope === 'all' ? [personal, ...work] : [personal];
  };
  const budList = (mode: '' | 'asap' | 'today' | 'sheet' | 'unassigned-storage' = '', biz?: string, archived = false): ReactNode => {
    // this list's edit pop-up, for ✏️ Edit on an item's page
    let budgetApi: { edit: (row: any) => void } | undefined;
    // the category an item is filed by here: in a business's tab, an item for Both goes by its 💼 Category for work
    const catField = (r: any) => (biz && biz !== '*' && r.share === 'Both' ? 'catWork' : 'cat');
    // in a business's tab only business categories make a card: an item still filed under a personal one (🍽️ Diet) is under No category, to drag into a work one
    const bizTab = !!biz && biz !== '*', scopes = biz === '*' ? undefined : biz ? [biz] : [], workCats = new Set(bizCatList(list, scopes).map((c: any) => c.name));
    const catValue = (r: any) => { const v = catField(r) === 'catWork' ? r.catWork : r.cat || r.catWork; return !bizTab || workCats.has(topCat(v)) ? v : ''; };
    // 🟢 in stock / 🔴 out of stock, after an item's name in the By category / By business area cards; a tap switches it
    // ✋ dragged within its card: the card's items keep that order
    const reorderBud = (inOrder: any[]) => inOrder.forEach((r: any, i: number) => { if (r.ord !== i) patch('bud', r.id, { ord: i, edited: new Date().toISOString() }); });
    // * how much is bought: "* 2 × 5 kg" (qty × purchase unit value and unit), or just the qty
    const buyQtyChip = (r: any) => {
      const q = +r.qty || 0, bq = +r.buyQty || 0, unit = String(r.buyUnit || '').trim();
      const txt = bq || unit ? `${q > 1 ? `${q} × ` : ''}${bq || ''}${unit ? ` ${unit}` : ''}`.trim() : q ? `${q}` : '';
      return txt ? <span className="buy-qty" title="Purchase quantity">* {txt}</span> : null;
    };
    const stockDot = (r: any) => (
      <button type="button" className={'stock-dot' + (r.stock ? ' in' : ' out')} title={`${r.stock ? 'In stock' : 'Out of stock'} (${stockText(r)}): tap to say how many you have`} aria-label={`${r.name || 'Item'}: ${r.stock ? 'in stock' : 'out of stock'}`} aria-pressed={!!r.stock}
        onClick={(e) => { e.stopPropagation(); const ch = askHave(r); if (ch) patch('bud', r.id, { ...ch, edited: new Date().toISOString() }); }}>{r.stock ? '🟢' : '🔴'}</button>
    );
    const asap = mode === 'asap';
    const unassignedStorage = mode === 'unassigned-storage';
    return (
    <>
    {archived || unassignedStorage ? null : bagBar}
    {mode === '' && biz && biz !== '*' && !archived ? <CustomerBar key={biz} value={+list('biz').find((b: any) => String(b.id) === biz)?.customers || 0} variable={buds.filter((b: any) => !b.arch && b.ctype === 'Variable cost' && inBiz(b, biz)).length} onSave={(n) => setCustomers(biz, n)} /> : null}
    {!editorOnly && mode === '' && !archived ? (
      <div style={{ margin: '0 0 8px' }}>
        <BudgetImport destinations={importDestinations(biz)} onDone={addVendors} />
      </div>
    ) : null}
    {/* which category a card goes by: an item for Both in a business's tab, its 💼 Category for work */}
    <Crud
      key={`${mode}-${biz || 'personal'}-${archived}`}
      k="bud"
      filterPreferenceKey={editorOnly ? undefined : `lifemgr-budget-filters:${JSON.stringify([scope, mode, biz ?? '', archived])}`}
      controller={(api) => { budgetApi = api; if (editorOnly) controller?.(api); }}
      onOpen={(r) => openBudget(r, budgetApi?.edit)}
      // 🎨 variations (the same item in another colour) sit under their item, each added with ↳＋ Variation
      // 🧩 in a business's or job's tab: its items as a card per business area (Lists › Areas), like Goals' By area
      ownView={mode === 'sheet' ? {
        label: 'Sheet', ic: '📊', only: true,
        render: (rows, actions) => <MonthlyBudgetSheet rows={rows} budgets={buds}
          expenses={exps.filter((expense) => inTopScope(C.exp, expense, scope))} bought={bought} edit={readOnly ? undefined : actions.edit} />,
      } : [
        // 🏷️ in every tab: a card per category (its sub-categories with it); dragged into another card, an item takes that category
        // (an item for Both has a 💼 Category for work too: a business's tab goes by that one, Personal and All by its own)
        { label: 'By category', ic: '🏷️', render: (rows, act) => (
          <GroupedCards k="bud" rows={rows} none="No category"
            groupOf={(r) => topCat(catValue(r))}
            // 🗂️ a sub-card per sub-category (empty ones too, to drop into)
            subOf={(r) => String(catValue(r) || '').split(SUB_SEP)[1] || ''}
            subsOf={(g) => [].concat((bizTab ? bizCatList(list, [biz]) : bothCats(list, scopes)).find((c: any) => c.name === g)?.subs || [])}
            subLabel={(sub, g) => { const cats = bothCats(list, scopes); const ic = catIcon(cats, `${g}${SUB_SEP}${sub}`); return `${ic && ic !== catIcon(cats, g) ? ic + ' ' : ''}${sub}`; }}
            groupLabel={(g) => `${catIcon(bothCats(list, scopes), g) || '🏷️'} ${g}`}
            onOpen={(r) => openBudget(r, act.edit)}
            onMove={(r, g) => patch('bud', r.id, { [catField(r)]: g === 'No category' ? '' : g, edited: new Date().toISOString() })}
            img={(r) => (r.photo ? <AttImg att={r.photo} alt="" className="logo" /> : <span className="logo-ic" aria-hidden="true">💰</span>)} badge={(r) => <>{buyQtyChip(r)}{stockDot(r)}{bought(r)}</>} onReorder={reorderBud} />
        ) },
        ...(biz && biz !== '*' ? [{ label: 'By business area', ic: '🧩', render: (rows: any[], act: any) => (
        <GroupedCards k="bud" rows={rows} none="No business area"
          groupOf={(r) => String(r.wcat || '').split(SUB_SEP)[0]}
          // 🗂️ a sub-card per sub-area ("Kitchen › Prep"), empty ones too
          subOf={(r) => String(r.wcat || '').split(SUB_SEP)[1] || ''}
          subsOf={(g) => wcatValues(list).filter((v: string) => v.startsWith(g + SUB_SEP)).map((v: string) => v.split(SUB_SEP)[1]).filter(Boolean)}
          subLabel={(sub, g) => { const ic = wcatIcon(list, `${g}${SUB_SEP}${sub}`); return `${ic ? ic + ' ' : ''}${sub}`; }}
          groupLabel={(g) => `${wcatIcon(list, g) ? wcatIcon(list, g) + ' ' : '🧩 '}${g}`}
          extraGroups={[...new Set(wcatValues(list).map((v: string) => v.split(SUB_SEP)[0]))].filter(Boolean) as string[]}
          onOpen={(r) => openBudget(r, act.edit)}
          // ✋ dragged into another area's card, an item takes that business area (No business area clears it)
          onMove={(r, g) => patch('bud', r.id, { wcat: g === 'No business area' ? '' : g, edited: new Date().toISOString() })}
          img={(r) => (r.photo ? <AttImg att={r.photo} alt="" className="logo" /> : <span className="logo-ic" aria-hidden="true">💰</span>)} badge={(r) => <>{buyQtyChip(r)}{stockDot(r)}{bought(r)}</>} onReorder={reorderBud} />
      ) }] : []),
        // 👤 in All and Personal: a card per 🧭 life area
        ...(!biz || biz === '*' ? [
          { label: 'By life area', ic: '🧭', render: (rows: any[], act: any) => (
            <GroupedCards k="bud" rows={rows} none="No life area"
              groupOf={(r) => topCat(r.area || '')}
              subOf={(r) => String(r.area || '').split(SUB_SEP)[1] || ''}
              groupLabel={(g) => `${prodIcon(list(PROD_CATS_KEY), g) || '🧭'} ${g}`}
              subLabel={(sub, g) => { const ic = prodIcon(list(PROD_CATS_KEY), `${g}${SUB_SEP}${sub}`); return `${ic && ic !== prodIcon(list(PROD_CATS_KEY), g) ? ic + ' ' : ''}${sub}`; }}
              extraGroups={prodCatNames(list(PROD_CATS_KEY))}
              onOpen={(r) => openBudget(r, act.edit)}
              // ✋ dragged into another area's card, an item takes that life area (No life area clears it)
              onMove={(r, g) => patch('bud', r.id, { area: g === 'No life area' ? '' : g, edited: new Date().toISOString() })}
              img={(r) => (r.photo ? <AttImg att={r.photo} alt="" className="logo" /> : <span className="logo-ic" aria-hidden="true">💰</span>)} badge={(r) => <>{buyQtyChip(r)}{stockDot(r)}{bought(r)}</>} onReorder={reorderBud} />
          ) },
        ] : []),
        // 🔁 in every tab (Personal and a business's): a card per how often it's paid — one-time, monthly, yearly…
        { label: 'By payment recurring', ic: '🔁', render: (rows: any[], act: any) => (
          <GroupedCards k="bud" rows={rows} none="Free"
            groupOf={(r) => (budgetPayType(r) === 'Free' ? '' : r.rec || 'Monthly')}
            groupLabel={(g, items) => `${({ 'One-time': '1️⃣', Daily: '📆', Weekly: '🗓️', Monthly: '🌙', Quarterly: '🔂', Yearly: '🎂', 'Every 5 years': '⏳', Free: '🆓' } as Record<string, string>)[g] || '🔁'} ${g} (${money(items.reduce((total, item) => total + totalCurrent(item), 0))})`}
            extraGroups={RECUR} groupOrder={RECUR}
            onOpen={(r) => openBudget(r, act.edit)}
            // ✋ dragged into another card, an item is paid that often instead
            onMove={(r, g) => patch('bud', r.id, g === 'Free'
              ? { payType: 'Free', rec: '', lim: 0, min: '', cur: '', ideal: '', emiDownPayment: '', emiTotal: '', emiAmount: '', edited: new Date().toISOString() }
              : { ...(budgetPayType(r) === 'Free' ? { payType: 'Cash' } : {}), rec: g === 'Not set' ? 'Monthly' : g, edited: new Date().toISOString() })}
            img={(r) => (r.photo ? <AttImg att={r.photo} alt="" className="logo" /> : <span className="logo-ic" aria-hidden="true">💰</span>)} badge={(r) => <>{buyQtyChip(r)}{stockDot(r)}{bought(r)}</>} onReorder={reorderBud} />
        ) },
        // 💳 by how it's paid: Cash, Free or EMI
        { label: 'By payment type', ic: '💳', render: (rows: any[], act: any) => (
          <GroupedCards k="bud" rows={rows} none="Cash"
            groupOf={(r) => budgetPayType(r)}
            groupLabel={(g, items) => `${({ Cash: '💵', Free: '🆓', EMI: '💳' } as Record<string, string>)[g] || '💳'} ${g} (${money(items.reduce((total, item) => total + totalCurrent(item), 0))})`}
            extraGroups={['Cash', 'Free', 'EMI']} groupOrder={['Cash', 'Free', 'EMI']}
            onOpen={(r) => openBudget(r, act.edit)}
            onMove={(r, g) => patch('bud', r.id, g === 'Free'
              ? { payType: 'Free', min: '', cur: '', ideal: '', lim: 0, buyPrice: '', basePrice: '', minName: '', minUrl: '', minBrand: [], curName: '', curUrl: '', curBrand: [], idealName: '', idealUrl: '', idealBrand: [], ctype: '', cdir: '', emiDownPayment: '', emiTotal: '', emiAmount: '', rec: '', days: [], mday: '', ymon: '', due: '', edited: new Date().toISOString() }
              : { payType: g, ...(g === 'Cash' ? { emiDownPayment: '', emiTotal: '', emiAmount: '' } : {}), ...(!r.rec ? { rec: 'Monthly' } : {}), edited: new Date().toISOString() })}
            img={(r) => (r.photo ? <AttImg att={r.photo} alt="" className="logo" /> : <span className="logo-ic" aria-hidden="true">💰</span>)} badge={(r) => <>{buyQtyChip(r)}{stockDot(r)}{bought(r)}</>} onReorder={reorderBud} />
        ) },
      ]}
      parentField="varOf"
      childLabel="variation"
      childIcon="🎨"
      titleSuffix={(r) => <>{r.varType && r.varValue ? <span className="mu" style={{ fontWeight: 400 }}> ({r.varType}: {r.varValue})</span> : null}{netWeightSuffix(r)}{r.varType && r.varValue ? null : <Look b={r} />}{bought(r)}{String(r.hi || '').trim() ? <span className="mu" style={{ fontWeight: 400 }}> ({String(r.hi).trim()})</span> : null}<button type="button" className="lk budget-open-page" style={{ marginLeft: 8 }} onClick={() => openBudget(r, budgetApi?.edit)}>Open page →</button></>}
      freeze
      empty={unassignedStorage ? 'No budget items with unassigned storage.' : bagF ? 'No budget items in that bag.' : asap ? 'Nothing to buy ASAP — budgets that are Important, Urgent and out of stock show here.' : mode === 'today' ? 'Nothing to buy today — daily budgets, and weekly / monthly / quarterly / yearly ones whose day is today, show here.' : 'No budgets yet.'}
      noAdd={editorOnly || archived}
      filter={(r) => !editorOnly && !!r.arch === archived && inBudTab(r, biz) && (unassignedStorage ? !String(r.inBag ?? '').trim() && !inBags(r).length : bagOk(r)) && (!asap || (!!r.important && !!r.urgent && !r.stock)) && (mode !== 'today' || (buyToday(r) && (budgetEmi(r, exps)?.left ?? 1) > 0))}
      editable
      duplicable
      reorderable={asap && 'asapOrder'}
      dupReset={{ asapOrder: null, twin: '', hab: '', isHab: false, log: {} }}
      photoInTitle
      confirmDelete="budget"
      defaults={{ payType: 'Cash', rec: mode === 'today' ? 'Daily' : 'Monthly', qty: '1', ...(asap ? { important: 'on', urgent: 'on' } : {}), ...(biz && biz !== '*' ? { biz, share: 'Work' } : {}) }}
      card={card}
      fieldTotals={{
        // how many items are listed (filters included), under the Name heading
        name: (rows) => `${rows.length} item${rows.length === 1 ? '' : 's'}`,
        ideal: (rows) => money(rows.reduce((a: number, r: any) => a + (+r.ideal || 0), 0)),
        min: (rows) => money(rows.reduce((a: number, r: any) => a + (+r.min || 0), 0)),
        cur: (rows) => money(rows.reduce((a: number, r: any) => a + totalCurrent(r), 0)),
        lim: (rows) => money(rows.reduce((a: number, r: any) => a + (+r.lim || 0), 0)),
      }}
      totalTiles={(rows) => [
        ['Showing', `${rows.length} item${rows.length === 1 ? '' : 's'}`],
        ['Price range', priceRange({ min: rows.reduce((a: number, r: any) => a + (+r.min || 0), 0), ideal: rows.reduce((a: number, r: any) => a + (+r.ideal || 0), 0) }) || '—'],
        ['Total current price', money(rows.reduce((a: number, r: any) => a + totalCurrent(r), 0))],
        ['Total amount', <>{money(rows.reduce((a: number, r: any) => a + (+r.lim || 0), 0))}<small className="ftile-sub">{money(Math.round(rows.reduce((a: number, r: any) => a + monthlyCost(r, exps), 0)))} per month</small></>],
      ]}
      tableHide={[
        'important', 'urgent', 'merch', 'buyQty', 'buyQtyWork', 'baseQty',
        'plc', 'sw', 'hab', 'due', 'days', 'catWork', 'isHab',
        'nPer', 'nCal', 'nPro', 'nCarb', 'nFat', 'nFib', 'have', 'lim',
        ...(scope === 'work' ? ['nw', 'gender', 'inBag'] : []),
      ]}
      tableHideExtras={['Book value', 'Size', 'Versions', 'When', ...(scope === 'work' ? ['In bag'] : [])]}
      tableOrder={['name', 'brands', 'merch', 'payType', 'rec', 'use', 'qty', 'buyQty', 'buyQtyWork', 'buyUnit', 'Purchase price', 'baseQty', 'baseUnit', 'Base unit price', 'Price per base unit', 'Qty for work', 'Price range', 'min', 'cur', 'ideal', 'Cost per use', 'lim', ...BUDGET_COST_COLUMNS, 'emiLeft', 'stock', 'ctype', 'cdir', 'nw', 'cat', 'area', 'work', 'kind', 'season', '*', 'notes', 'tags']}
      extra={[
        // 🏭 a fixed asset's worth now (cost less depreciation so far)
        ...(list('bud').some(isAsset) ? [{ l: 'Book value', ic: '🏭', cell: (r: any) => { if (!isAsset(r)) return null; const d = depreciation(r); return <span title={`Cost ${money(d.cost)} · ${d.pct}% depreciated${d.perMonth ? ` · ${money(d.perMonth)} a month` : ''}`}><b>{money(d.book)}</b> <span className="mu">· {d.pct}% down</span></span>; } }] : []),
        { l: 'Cost per use', ic: '♻️', after: 'ideal', cell: (r) => (costPerUse(r) ? fmAmt(costPerUse(r)) : null) },
        { l: 'Qty for work', ic: '💼', after: 'qty', cell: (r) => (r.share === 'Both' && +r.qtyWork ? r.qtyWork : null) },
        { l: 'Size', ic: '📐', after: 'qty', cell: (r) => sizeText(r) || null },
        // 📏 one base unit's price: base unit value × current price (e.g. 1 × ₹1.65 = ₹1.65 a spoon)
        { l: 'Base unit price', ic: '📏', after: 'baseUnit', cell: (r) => (+r.baseQty && +r.cur ? <>{money(+r.baseQty * +r.cur)} <small className="mu">{+r.baseQty} × {money(+r.cur)}{r.baseUnit ? ` a ${r.baseUnit}` : ''}</small></> : null) },
        // ⚖️ price of one base unit from purchase unit conversion and yield (₹ per g / ml / pcs), never rounded early
        { l: 'Price per base unit', ic: '⚖️', after: 'baseUnit', cell: (r: any) => budgetUnitPriceText(r) || null },
        // 🧾 one purchase unit's price: purchase unit value × current price (e.g. 100 × ₹1.65 = ₹165 a pack)
        { l: 'Purchase price', ic: '🧾', after: 'buyUnit', cell: (r) => (+r.buyQty && +r.cur ? <>{money(+r.buyQty * +r.cur)} <small className="mu">{+r.buyQty} × {money(+r.cur)}{r.buyUnit ? ` a ${r.buyUnit}` : ''}</small></> : null) },
        { l: 'Versions', ic: '🏷️', after: 'cur', cell: (r) => (versions(r).length ? versions(r).map(([l, n, , u]) => <div key={l}>{l.split(' ')[0]} {versionText(n, u)}</div>) : null) },
        { l: 'Price range', ic: '💰', after: 'qty', cell: (r) => priceRange(r) || null, total: (rows) => priceRange({ min: rows.reduce((a: number, r: any) => a + (+r.min || 0), 0), ideal: rows.reduce((a: number, r: any) => a + (+r.ideal || 0), 0) }) },
        // when a weekly / monthly / quarterly / yearly budget falls
        { l: 'When', ic: '📅', after: 'rec', cell: (r) => (budgetPayType(r) === 'Free' ? null : r.rec === 'Weekly' && [].concat(r.days || []).length ? [].concat(r.days).map((d: string) => d.slice(0, 3)).join(', ') : budgetWhen(r).replace(/^ \(|\)$/g, '') || null) },
        // Important / Urgent as small badges in the table, like Todo
        { l: 'Flags', ic: '🚩', after: 'nw', cell: (r) => (r.important || r.urgent ? <span className="flags">{r.important ? <span className="tag" title="Important">📌</span> : null}{r.urgent ? <span className="tag" title="Urgent">🚨</span> : null}</span> : null) },
        // the bags (Lists › Bags) this item is kept in
        { l: 'In bag', ic: '👜', after: 'merch', cell: (r) => inBags(r).length ? inBags(r).map((g: any) => <span key={g.id} className="tag withpic">{g.photo ? <AttImg att={g.photo} alt="" className="logo" /> : `${g.icon || '👜'} `}{g.name}{g.kept ? ` · ${g.kept}` : ''}</span>) : null },
        ...(mode === 'today' ? [{ l: "Today's cost", ic: '🛒', after: 'lim', cell: (r: any) => money(amountPerDay(r)), total: (rows: any[]) => `Total ${money(rows.reduce((a, r) => a + amountPerDay(r), 0))}` }] : []),
        ...currentCostColumns,
        // 👪 with its child items: all ever spent on it and on them; on a child, its parent
        { l: 'With child items', ic: '👪', after: 'lim', cell: (b) => { const fam = familySpent(b, exps, buds); const forItem = b.relOf ? buds.find((x: any) => String(x.id) === String(b.relOf)) : null; return fam.related.length ? <span title={fam.related.map((x) => `${x.b.name}: ${money(x.s)}`).join('\n')}>{money(fam.total)} <small className="mu">({fam.related.length} child item{fam.related.length === 1 ? '' : 's'})</small></span> : forItem ? <span className="mu">👪 Parent: {forItem.name}</span> : null; } },
      ]}
      onChange={(form, name) => {
        const el = form.elements as any;
        if (name === 'payType') {
          if (el.payType?.value !== 'Free' && el.rec && !el.rec.value) {
            el.rec.value = 'Monthly';
            el.rec.dispatchEvent(new Event('change', { bubbles: true }));
          }
          if (el.payType?.value !== 'EMI' && el.emiAmount) delete el.emiAmount.dataset.auto;
        }
        if (name === 'emiAmount' && el.emiAmount) delete el.emiAmount.dataset.auto;
        if (el.payType?.value === 'EMI' && ['payType', 'emiTotal', 'cur', 'min', 'ideal', 'qty'].includes(name || '')) {
          const totalInstalments = emiCount(el.emiTotal?.value);
          const price = budPrice({ cur: el.cur?.value, min: el.min?.value, ideal: el.ideal?.value });
          const qty = Number(el.qty?.value) || 1;
          const totalAmount = price > 0 ? qty * price : 0;
          if (totalInstalments > 0 && totalAmount > 0 && el.emiAmount && (!el.emiAmount.value || el.emiAmount.value === el.emiAmount.dataset.auto)) {
            const perEmi = String(Math.round((totalAmount / totalInstalments) * 100) / 100);
            el.emiAmount.dataset.auto = perEmi;
            setFieldValue(el.emiAmount, perEmi);
          }
        }
        // ⚖️ net weight = gross − tare (unless you typed a net weight yourself)
        if ((name === 'gross' || name === 'tare') && el.wt && el.gross && el.tare) {
          const g = +el.gross.value, t = +el.tare.value, box = el.wt as HTMLInputElement;
          if (g > 0 && t >= 0 && g > t && (!box.value || box.dataset.auto === box.value)) { const v = String(Math.round((g - t) * 1000) / 1000); box.dataset.auto = v; setFieldValue(box, v); }
        }
        // the name suggests the category and sub-category, unless you've picked one yourself (Related to changes which list it's from)
        if (name === 'name' || name === 'share') {
          if (name === 'name' && el.sw) {
            const software = list('sw').find((s: any) => String(s.name || '').trim().toLocaleLowerCase() === el.name.value.trim().toLocaleLowerCase());
            const box = el.sw as HTMLInputElement | HTMLSelectElement;
            if (!box.value || box.value === box.dataset.autoSoftware) {
              const value = software ? String(software.id) : '';
              if (box.value !== value) {
                box.dataset.autoSoftware = value;
                if (box instanceof HTMLInputElement) setFieldValue(box, value);
                else { box.value = value; box.dispatchEvent(new Event('change', { bubbles: true })); }
              }
            }
          }
          const guess = () => {
            const cat = (form.elements as any).cat as HTMLInputElement | undefined;
            if (!cat || (cat.value && cat.value !== (cat.dataset.auto || ''))) return;
            const g = guessBudgetCat(list, el.name.value, el.share?.value, new FormData(form).getAll('biz').map(String));
            if (g && g !== cat.value) { cat.dataset.auto = g; setSplitValue(cat, g); }
          };
          // a new Related to swaps the category list first
          if (name === 'share') setTimeout(guess, 50); else guess();
          return;
        }
        if (name === 'cat' || name === 'area') {
          const changes = budgetAreaChanges(list, { share: el.share?.value, cat: el.cat?.value, area: el.area?.value }, name);
          if ('area' in changes && el.area && el.area.value !== changes.area) {
            el.area.value = changes.area;
            el.area.dispatchEvent(new Event('change', { bubbles: true }));
          }
          if ('cat' in changes && el.cat && el.cat.value !== changes.cat) setSplitValue(el.cat, changes.cat);
          return;
        }
        // 🔗 picking the item it's the same as fills in the shared details (saving copies the rest, e.g. its photo)
        if (name === 'twin') {
          const src = list('bud').find((x: any) => String(x.id) === el.twin.value);
          if (!src) return;
          ['name', 'ideal', 'min', 'cur'].forEach((n) => { const x = el[n]; if (x instanceof HTMLInputElement && src[n] != null) setFieldValue(x, String(src[n])); });
          // material and colour can each be several
          (['material', 'color'] as const).forEach((n) => { if (src[n] != null) setChipValues(form, n, [].concat(src[n] || []).map(String).filter(Boolean)); });
          ['rec', 'kind', 'nw'].forEach((n) => { const x = el[n]; if (x instanceof HTMLSelectElement && src[n]) { x.value = src[n]; x.dispatchEvent(new Event('change', { bubbles: true })); } });
          return;
        }
        if (name !== 'sw') return;
        const sw = list('sw').find((x: any) => String(x.id) === el.sw.value);
        if (!sw) return;
        // a blank name takes the software's
        if (!el.name.value.trim()) setFieldValue(el.name, sw.name);
      }}
      // 📄 linked documents list this budget item back
      // 🗄️ archive, or bring back, the ticked items
      bulk={(rows, clear) => (
        <>
        <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={() => { rows.forEach((r) => patch('bud', r.id, { arch: !archived, edited: new Date().toISOString() })); clear(); }}>
          {archived ? `📤 Unarchive ${rows.length}` : `🗄️ Archive ${rows.length}`}
        </button>
        {archived ? null : <BulkBudget rows={rows} onDone={(pairs) => {
          pairs.forEach(([b, r]) => {
            bothTotal(r); syncStock(r); habSync(r); twinSync(b, r);
            const role = linkedBudgetRole(r, list('role'));
            if (role && (b.use !== r.use || b.rec !== r.rec)) {
              const { rec, days } = budgetRoleFields(r);
              if (rec) patch('role', role.id, { rec, days, edited: new Date().toISOString() });
            }
          });
          clear();
        }} />}
        </>
      )}
      // 🏷️ Brands is asked per version (minimum, current, ideal), so it isn't in the form
      formHide={['brands']}
      onAdded={(r0) => { const r = stockFix(brandSync(null, withBudgetLifeArea(r0))); placeSync(null, r); bothTotal(r); syncStock(r); addVendors([r]); habSync(r); bagSync(r); syncBagParent(r); syncBackLinks(list, patch, 'bud', 'docs', 'buds', null, r); twinSync(null, r); fillBudgetHindi(r); }}
      onEdited={(b, r0) => { const r = stockFix(brandSync(b, withBudgetLifeArea({ ...r0, ...(b.varOf ? preserveBudgetVariationDetails(b) : {}), ...(r0.have === '' || r0.have === undefined ? { have: budHave(b) } : {}) }, b))); varSync(r); placeSync(b, r); bothTotal(r); syncStock(r); addVendors([r]); habSync(r); bagSync(r); syncBagParent(r); syncBackLinks(list, patch, 'bud', 'docs', 'buds', b, r); twinSync(b, r); fillBudgetHindi(r, b); }}
      onDeleted={(r) => { placeSync(r, null); habGoneFor(r); bagGone(r); syncBagParent({ ...r, inBag: '' }); syncBackLinks(list, patch, 'bud', 'docs', 'buds', r, null); }}
      prepEdit={prepBud}
    />
    {editorOnly || archived || mode !== '' ? null : <ArchivedFold n={buds.filter((b: any) => b.arch && inBudTab(b, biz)).length} id="bud">{budList(mode, biz, true)}</ArchivedFold>}
    </>
    );
  };
  if (editorOnly) return <div className="crud-ghost">{budList('', '*')}</div>;
  return (
    <>
    <Tabbed
      // next to a business's tab, the main one is your personal budget
      label={activeBiz.length ? '👤 Personal' : 'Budget'}
      main={<ListOrAnalytics list={budList()} analytics={budAnalytics('')} />}
      // always: 🗂️ All, then 👤 Personal, then each business (then Buy ASAP / Buy today)
      before={[['🗂️ All', <ListOrAnalytics key="all" list={budList('', '*')} analytics={budAnalytics('*')} />]]}
      more={[...activeBiz.map((b: any) => [`🏢 ${b.name}`, <ListOrAnalytics key={b.id} list={budList('', String(b.id))} analytics={budAnalytics(String(b.id))} />] as [string, ReactNode]), ['📊 Monthly budget sheet', budList('sheet', '*')], ['⚡ Buy ASAP', budList('asap')], ['🛒 Buy today', <>{todayMoney}{budList('today')}</>], ['📦 Unassigned Storage', budList('unassigned-storage', '*')], ['⚙️ Settings', <BudgetSettings key="settings" />]]}
    />
    {openBudgetItem ? <BudgetItemPage key={openBudgetId} b={openBudgetItem} onClose={() => setOpenBudgetId(null)} onEdit={editBudget ? () => { setOpenBudgetId(null); editBudget(openBudgetItem); } : undefined} /> : null}
    </>
  );
}

/** ⚙️ How your money is meant to split: a share each for needs, wants, investment, saving and giving (adding up to 100%). */
export const BUD_SPLIT: [string, string, string, number][] = [
  ['needs', '🏠 Needs', 'Rent, food, bills, transport: what you can’t do without', 50],
  ['wants', '🎉 Wants', 'Eating out, shopping, trips, hobbies', 20],
  ['invest', '📈 Investment', 'Stocks, mutual funds, gold, property', 15],
  ['save', '🏦 Saving', 'Emergency fund and savings goals', 10],
  ['give', '🤲 Give', 'Charity, gifts, helping family', 5],
];
const BUDGET_MODES = [['all', 'All'], ['life', 'Personal'], ['work', 'Work']] as const;
function BudgetSettings() {
  const { S, setKey, list } = useStore();
  const saved = S.budSplit || {};
  const mine = list('bud').filter((b: any) => !b.arch && b.share !== 'Work' && !bizIds(b).length);
  const exps = list('exp');
  const budgeted: Record<string, number> = { needs: sumOf(mine.filter((b: any) => b.nw === 'Need').map((b: any) => ({ a: monthlyCost(b, exps) })), 'a'), wants: sumOf(mine.filter((b: any) => b.nw === 'Want').map((b: any) => ({ a: monthlyCost(b, exps) })), 'a') };
  const currentAmounts: Record<string, number> = Object.fromEntries(BUD_SPLIT.map(([key]) => [key, 0]));
  mine.forEach((b: any) => {
    const bucket = b.budgetType === 'Investment' ? 'invest'
      : b.budgetType === 'Saving' ? 'save'
        : b.budgetType === 'Giving (Donations)' ? 'give'
          : b.nw === 'Need' ? 'needs' : b.nw === 'Want' ? 'wants' : '';
    if (bucket) currentAmounts[bucket] += monthlyCost(b, exps);
  });
  const currentTotal = Object.values(currentAmounts).reduce((sum, amount) => sum + amount, 0);
  const suggestedCurrent: Record<string, number> = Object.fromEntries(BUD_SPLIT.map(([key, , , suggested]) => [
    key,
    currentTotal ? Number(((currentAmounts[key] / currentTotal) * 100).toFixed(2)) : suggested,
  ]));
  if (currentTotal) {
    const largest = BUD_SPLIT.reduce((best, [key]) => currentAmounts[key] > currentAmounts[best] ? key : best, BUD_SPLIT[0][0]);
    suggestedCurrent[largest] += Number((100 - Object.values(suggestedCurrent).reduce((sum, share) => sum + share, 0)).toFixed(2));
  }
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries([...BUD_SPLIT.map(([k, , , d]) => [k, String(saved[k] ?? d)]), ['income', String(saved.income ?? '')]]));
  const [currentOverride, setCurrentOverride] = useState<Record<string, string> | null>(() => saved.current
    ? Object.fromEntries(BUD_SPLIT.map(([key]) => [key, String(saved.current[key] ?? suggestedCurrent[key])]))
    : null);
  const currentV = currentOverride || Object.fromEntries(BUD_SPLIT.map(([key]) => [key, String(suggestedCurrent[key])]));
  const [workingHours, setWorkingHours] = useState(() => Object.fromEntries(
    BUDGET_MODES.map(([mode]) => [mode, String(saved.workingHours?.[mode] ?? '')]),
  ));
  const [workingDays, setWorkingDays] = useState(() => Object.fromEntries(
    BUDGET_MODES.map(([mode]) => [mode, String(saved.workingDays?.[mode] ?? '')]),
  ));
  const [splitView, setSplitView] = useState<'ideal' | 'current'>('ideal');
  const [ok, setOk] = useState('');
  const activeValues = splitView === 'ideal' ? v : currentV;
  const total = BUD_SPLIT.reduce((a, [k]) => a + (+activeValues[k] || 0), 0);
  const income = +v.income || 0;
  const split = Object.fromEntries(BUD_SPLIT.map(([key, label]) => [label, +activeValues[key] || 0]));
  const setShare = (key: string, value: string) => {
    if (splitView === 'ideal') setV((previous) => ({ ...previous, [key]: value }));
    else setCurrentOverride((previous) => ({ ...currentV, ...previous, [key]: value }));
  };
  const save = () => {
    setKey('budSplit', {
      ...Object.fromEntries(BUD_SPLIT.map(([k]) => [k, +v[k] || 0])),
      current: Object.fromEntries(BUD_SPLIT.map(([k]) => [k, +currentV[k] || 0])),
      income: income || null,
      workingHours: Object.fromEntries(BUDGET_MODES.map(([mode]) => [mode, +workingHours[mode] || null])),
      workingDays: Object.fromEntries(BUDGET_MODES.map(([mode]) => [mode, +workingDays[mode] || null])),
    });
    setOk(total === 100 ? 'Saved ✓' : `Saved ✓ (they add up to ${total}%, not 100%)`);
    setTimeout(() => setOk(''), 2500);
  };
  return (
    <div className="card" style={{ maxWidth: 720 }}>
      <h3 style={{ marginTop: 0 }}>⚙️ How your money splits</h3>
      <p className="mu" style={{ marginTop: 0 }}>{splitView === 'ideal' ? 'Set the ideal share of your income for each bucket.' : 'Set the current share separately from Ideal; it starts from your existing personal monthly budget amounts.'} Together they should make 100%.</p>
      <label style={{ maxWidth: 260 }}>💵 Monthly income (optional)<input type="text" inputMode="decimal" value={v.income} placeholder="e.g. 80000" onChange={(e) => /^\d*\.?\d*$/.test(e.target.value) && setV({ ...v, income: e.target.value })} /></label>
      <table className="bsplit">
        <thead><tr><th>Bucket</th><th>{splitView === 'ideal' ? 'Ideal share' : 'Current share'}</th>{income ? <th>Each month</th> : null}<th>Budgeted now</th></tr></thead>
        <tbody>
          {BUD_SPLIT.map(([k, l, hint]) => (
            <tr key={k}>
              <td><b>{l}</b><br /><small className="mu">{hint}</small></td>
              <td><span className="bsplit-in"><input type="text" inputMode="decimal" aria-label={`${l} percent`} value={activeValues[k]} onChange={(e) => /^\d*\.?\d*$/.test(e.target.value) && +e.target.value <= 100 && setShare(k, e.target.value)} /> %</span></td>
              {income ? <td>{money(Math.round((income * (+activeValues[k] || 0)) / 100))}</td> : null}
              <td>{k in budgeted ? <>{money(Math.round(budgeted[k]))}{income ? <small className="mu"> · {Math.round((budgeted[k] / income) * 100)}%</small> : null}</> : <span className="mu">—</span>}</td>
            </tr>
          ))}
          <tr className="bsplit-tot"><td><b>Total</b></td><td><b style={{ color: total === 100 ? 'var(--gr)' : 'var(--rd)' }}>{total}%</b></td>{income ? <td>{money(Math.round((income * total) / 100))}</td> : null}<td /></tr>
        </tbody>
      </table>
      <div style={{ maxWidth: 520, margin: '16px auto' }}>
        <div className="vtog" role="group" aria-label="Income split view" style={{ marginBottom: 10 }}>
          <button type="button" className={splitView === 'ideal' ? 'on' : ''} aria-pressed={splitView === 'ideal'} onClick={() => setSplitView('ideal')}>Ideal</button>
          <button type="button" className={splitView === 'current' ? 'on' : ''} aria-pressed={splitView === 'current'} onClick={() => setSplitView('current')}>Current</button>
        </div>
        <Pie title="🥧 Planned income split" data={split} fmt={(amount) => `${amount}%`} showAllSlices />
      </div>
      {total !== 100 ? <p style={{ color: 'var(--rd)', fontSize: 13 }}>{total < 100 ? `${100 - total}% isn’t given to anything yet.` : `That’s ${total - 100}% more than your income.`}</p> : null}
      <p className="mu" style={{ fontSize: 12 }}>Budgeted now shows personal monthly amounts by budget type and ⚖️ Need / Want.</p>
      <fieldset className="fsect">
        <legend>Working hours per day</legend>
        {BUDGET_MODES.map(([mode, label]) => (
          <label key={mode}>
            {label} mode
            <input type="text" inputMode="decimal" value={workingHours[mode]} placeholder="24"
              onChange={(e) => {
                const value = e.target.value;
                if (/^\d*\.?\d*$/.test(value) && Number(value || 0) <= 24) {
                  setWorkingHours((hours) => ({ ...hours, [mode]: value }));
                }
              }} />
          </label>
        ))}
        <small className="mu" style={{ flexBasis: '100%' }}>Cost breakdown uses the hours for the active mode. Leave a mode blank to use 24 hours.</small>
      </fieldset>
      <fieldset className="fsect">
        <legend>Working days per week</legend>
        {BUDGET_MODES.map(([mode, label]) => (
          <label key={mode}>
            {label} mode
            <select value={workingDays[mode]}
              onChange={(e) => {
                const value = e.target.value;
                setWorkingDays((days) => ({ ...days, [mode]: value }));
              }}>
              <option value="">7 days (default)</option>
              {[1, 2, 3, 4, 5, 6, 7].map((days) => <option key={days} value={days}>{days} {days === 1 ? 'day' : 'days'}</option>)}
            </select>
          </label>
        ))}
        <small className="mu" style={{ flexBasis: '100%' }}>Cost breakdown uses the working week for the active mode.</small>
      </fieldset>
      <div className="modal-act" style={{ justifyContent: 'flex-start' }}>
        <button type="button" className="btn" onClick={save}>Save</button>
        <button type="button" className="fclear" onClick={() => {
          const suggested = Object.fromEntries(BUD_SPLIT.map(([key, , , value]) => [key, String(value)]));
          if (splitView === 'ideal') setV({ ...suggested, income: v.income });
          else setCurrentOverride(suggested);
        }}>↺ Suggested split</button>
        {ok ? <span className="mu">{ok}</span> : null}
      </div>
    </div>
  );
}

/** The shared category list used by Expenses, Budgets and Vendors. */
/** A budget's likely category from its name: an earlier budget or expense with that name, a category named in it, or common words. */
export function guessBudgetCat(list: (k: string) => any[], name: string, share?: string, scopes?: string[]) {
  const work = share === 'Work';
  const cats = work ? bizCatList(list, scopes) : list(FIN_CATS_KEY);
  const inCategoryScope = (r: any) => !work || (!scopes?.length ? !bizIds(r).length : !bizIds(r).length || bizIds(r).some((id) => scopes.includes(id)));
  const budgets = list('bud').filter((b: any) => (b.share === 'Work') === work && inCategoryScope(b)).map((b: any) => ({ desc: b.name, cat: b.cat }));
  const expenses = list('exp').filter((e: any) => (e.share === 'Work') === work && inCategoryScope(e)).slice().sort((x: any, y: any) => String(y.date || '').localeCompare(String(x.date || '')));
  return guessCategory(name, cats, [...budgets, ...expenses]);
}

/** A category's sub-categories after adding, renaming or removing one; null when nothing should change (blank, or the name's taken). */
export function nextSubs(subs: string[], from: string | null, to: string | null) {
  const name = (to || '').trim();
  if (to !== null && (!name || subs.some((x) => x !== from && x.toLowerCase() === name.toLowerCase()))) return null;
  if (to === null) return subs.filter((x) => x !== from);
  return from === null ? [...subs, name] : subs.map((x) => (x === from ? name : x));
}

/** Categories with their sub-categories indented under them, each with its own actions. */
/** A category's sub-category icons with one set (or, blank, removed). */
const subIconsWith = (c: any, sub: string, icon: string) => { const m = { ...(c.subIc || {}) }; if (icon) m[sub] = icon; else delete m[sub]; return m; };

function CatTree({ rows, act, onSubs, uses, onOpen, onSubIcon, onMoveSubs, onReady, onReorder }: {
  onOpen?: (c: any) => void;
  /** ⠿ main categories dragged into a new order: their ids, top to bottom */
  onReorder?: (ids: any[]) => void;
  /** ✅ Ready? (this category is sorted) ticked or unticked right in the tree */
  onReady?: (c: any, ready: boolean) => void;
  /** ☑️ ticked sub-categories moved under another category */
  onMoveSubs?: (moves: { from: any; sub: string }[], to: any) => void;
  /** 😀 a sub-category's own icon (blank: its main category's) */
  onSubIcon?: (c: any, sub: string, icon: string) => void;
  rows: any[]; act: { edit: (r: any) => void; remove: (r: any) => void; add: (d?: Record<string, string>) => void; picked: (r: any) => boolean; toggle: (r: any) => void };
  onSubs: (c: any, subs: string[], renamed?: [string, string]) => void; uses: (value: string) => number;
}) {
  const change = (c: any, from: string | null, to: string | null) => {
    const subs = nextSubs([].concat(c.subs || []), from, to);
    if (subs) onSubs(c, subs, from !== null && to !== null ? [from, subs[subs.indexOf(to.trim())]] : undefined);
    // a renamed sub-category keeps its icon
    if (subs && from !== null && to !== null && c.subIc?.[from]) { onSubIcon?.(c, to.trim(), c.subIc[from]); onSubIcon?.({ ...c, subIc: { ...c.subIc, [to.trim()]: c.subIc[from] } }, from, ''); }
  };
  // ☑️ ticked sub-categories (as "category id · name"), moved or deleted together
  const [subSel, setSubSel] = useState<Set<string>>(new Set());
  const [moveTo, setMoveTo] = useState('');
  const sk = (c: any, x: string) => `${c.id}\u0000${x}`;
  const ticked = rows.flatMap((c: any) => [].concat(c.subs || []).filter((x: string) => subSel.has(sk(c, x))).map((sub: string) => ({ from: c, sub })));
  const flip = (c: any, x: string) => setSubSel((p) => { const n = new Set(p); if (n.has(sk(c, x))) n.delete(sk(c, x)); else n.add(sk(c, x)); return n; });
  const delTicked = () => {
    if (!window.confirm(`Delete ${ticked.length} sub-categor${ticked.length === 1 ? 'y' : 'ies'}? Expenses already filed under them keep them.`)) return;
    rows.forEach((c: any) => { const gone = ticked.filter((t) => t.from === c).map((t) => t.sub); if (gone.length) onSubs(c, [].concat(c.subs || []).filter((x: string) => !gone.includes(x))); });
    setSubSel(new Set());
  };
  const moveTicked = () => {
    const to = rows.find((c: any) => String(c.id) === moveTo);
    if (!to || !onMoveSubs) return;
    onMoveSubs(ticked.filter((t) => t.from !== to), to);
    setSubSel(new Set()); setMoveTo('');
  };
  // ⠿ drag a main category by its handle onto another to move it there
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const dropOn = (target: any) => {
    if (!onReorder || dragId === null || dragId === String(target.id)) { setDragId(null); setOverId(null); return; }
    const ids = rows.map((c: any) => String(c.id)).filter((id: string) => id !== dragId);
    const at = ids.indexOf(String(target.id)), from = rows.findIndex((c: any) => String(c.id) === dragId), to = rows.findIndex((c: any) => String(c.id) === String(target.id));
    ids.splice(from < to ? at + 1 : at, 0, dragId);
    onReorder(ids.map((id) => rows.find((c: any) => String(c.id) === id)!.id));
    setDragId(null); setOverId(null);
  };
  return (
    <div className="card cat-tree">
      {ticked.length ? (
        <div className="selbar ct-subbar">
          <b>{ticked.length} sub-categor{ticked.length === 1 ? 'y' : 'ies'} ticked</b>
          {onMoveSubs ? <>
            <select value={moveTo} onChange={(e) => setMoveTo(e.target.value)} aria-label="Move to category" style={{ width: 'auto' }}>
              <option value="">Move to…</option>
              {rows.map((c: any) => <option key={c.id} value={String(c.id)}>{c.icon ? `${c.icon} ` : ''}{c.name}</option>)}
            </select>
            <button type="button" className="btn" disabled={!moveTo} onClick={moveTicked}>↪ Move</button>
          </> : null}
          <button type="button" className="btn" style={{ background: 'var(--rd)', color: '#fff' }} onClick={delTicked}>🗑️ Delete</button>
          <button type="button" className="fclear" onClick={() => setSubSel(new Set())}>Clear</button>
        </div>
      ) : null}
      {rows.map((c: any) => (
        <div key={c.id}>
          <div className={'ct-row ct-main' + (dragId === String(c.id) ? ' dragging' : '') + (overId === String(c.id) && dragId !== String(c.id) ? ' dragover' : '')}
            onDragOver={onReorder ? (e) => { if (dragId === null) return; e.preventDefault(); if (overId !== String(c.id)) setOverId(String(c.id)); } : undefined}
            onDrop={onReorder ? (e) => { e.preventDefault(); dropOn(c); } : undefined}>
            {onReorder ? <span className="draghd" draggable title="Drag to move" aria-hidden="true" onDragStart={(e) => { setDragId(String(c.id)); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(c.id)); }} onDragEnd={() => { setDragId(null); setOverId(null); }}>⠿</span> : null}
            <input type="checkbox" className="selck" aria-label={`Select ${c.name}`} checked={act.picked(c)} onChange={() => act.toggle(c)} />
            {c.photo ? <AttImg att={c.photo} alt="" className="logo ct-pic" /> : null}
            <span>{onOpen ? <button type="button" className="lk ct-open" title="Open its page: everything filed under it" onClick={() => onOpen(c)}><b>{c.icon ? `${c.icon} ` : ''}{c.name}</b></button> : <b>{c.icon ? `${c.icon} ` : ''}{c.name}</b>} <small className="mu">{uses(c.name)} expense{uses(c.name) === 1 ? '' : 's'}</small></span>
            {onReady ? <button type="button" className={'x ready-tog' + (c.ready ? ' on' : '')} aria-pressed={!!c.ready} title={c.ready ? 'Ready: this category is sorted (click to undo)' : 'Not sorted yet: click once this category is sorted'} aria-label={`${c.name}: ${c.ready ? 'ready' : 'not ready'}`} onClick={() => onReady(c, !c.ready)}>{c.ready ? '✅' : '☐'}</button> : null}
            <button type="button" className="x" title="Add a sub-category" aria-label={`Add a sub-category to ${c.name}`} onClick={() => { const v = window.prompt(`New sub-category of ${c.name}`); if (v !== null) change(c, null, v); }}>↳＋</button>
            {onOpen ? <button type="button" className="x" title="Open its page: everything filed under it" aria-label={`Open ${c.name}`} onClick={() => onOpen(c)}>↗</button> : null}
            <button type="button" className="x" title="Edit" aria-label={`Edit ${c.name}`} onClick={() => act.edit(c)}>✏️</button>
            <button type="button" className="x" title="Delete" aria-label={`Delete ${c.name}`} onClick={() => act.remove(c)}>✕</button>
          </div>
          {[].concat(c.subs || []).map((x: string) => {
            const n = uses(`${c.name}${SUB_SEP}${x}`);
            return (
              <div key={x} className="ct-row ct-sub">
                <input type="checkbox" className="selck" aria-label={`Select ${x}`} checked={subSel.has(sk(c, x))} onChange={() => flip(c, x)} />
                <span><span className="subarrow" aria-hidden="true">↳</span> {c.subIc?.[x] ? `${c.subIc[x]} ` : ''}{x} {n ? <small className="mu">{n} expense{n === 1 ? '' : 's'}</small> : null}</span>
                {onSubIcon ? <button type="button" className="x" title="Its icon" aria-label={`Icon for ${x}`} onClick={() => { const v = window.prompt(`Icon for ${x} (an emoji; leave blank for ${c.icon || 'its category’s'})`, c.subIc?.[x] || ''); if (v !== null) onSubIcon(c, x, v.trim().slice(0, 8)); }}>😀</button> : null}
                <button type="button" className="x" title="Rename" aria-label={`Rename ${x}`} onClick={() => { const v = window.prompt('Rename sub-category', x); if (v !== null) change(c, x, v); }}>✏️</button>
                <button type="button" className="x" title="Delete" aria-label={`Delete ${x}`} onClick={() => { if (window.confirm(`Delete “${x}”? Expenses already filed under it keep it.`)) change(c, x, null); }}>✕</button>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

export function Categories() {
  const { S, list, setKey, add, patch } = useStore();
  // ↗ a category open as its own page: its expenses, budget items and vendors
  const [openCat, setOpenCat] = useState<{ c: any; work: boolean } | null>(null);
  const [businessCategoryScope, setBusinessCategoryScope] = useState('');
  const biz = useBizAreas();
  const isWork = (r: any) => r.share === 'Work' || bizIds(r).length > 0;
  const scopeHasRow = (r: any, scope: string) => !scope || bizIds(r).includes(scope);
  const used = (name: string, work = false, scope = '') => list('exp').filter((r: any) => topCat(r.cat) === name && isWork(r) === work && scopeHasRow(r, scope)).length;
  // 🎯 the budget items filed under a category (a business one: its work category, or a work item's category)
  // 🏪 the vendors in a category (a business one: work vendors)
  const vensIn = (name: string, work: boolean, scope = '') => list('ven').filter((v: any) => !v.arch && topCat(v.vcat) === name && (work ? (v.share === 'Work' || v.share === 'Both' || bizIds(v).length > 0) && scopeHasRow(v, scope) : v.share !== 'Work'));
  const budsIn = (name: string, work: boolean, scope = '') => list('bud').filter((b: any) => !b.arch && (work ? scopeHasRow(b, scope) && (topCat(b.catWork) === name || (isWork(b) && topCat(b.cat) === name)) : !isWork(b) && topCat(b.cat) === name));
  // a category, or one sub-category ("Diet › Grocery")
  const usedIn = (value: string, work: boolean, scope = '') => list('exp').filter((r: any) => isWork(r) === work && scopeHasRow(r, scope) && (r.cat === value || (!value.includes(SUB_SEP) && topCat(r.cat) === value))).length;
  // a starting set of business categories the first time (edit them freely)
  useEffect(() => {
    if (!list(BIZ_CATS_KEY).some((c: any) => !c.scope)) DEFAULT_BIZ_CATS.forEach(([name, icon], i) => add(BIZ_CATS_KEY, { id: Date.now() + i, name, icon, subs: [], created: new Date().toISOString() }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const card = (c: any, work: boolean, tag: ReactNode) => {
    const scope = String(c.scope || '');
    const expenseCount = used(c.name, work, scope);
    return (
    <>
      {/* 🖼️ its cover photo, like Lists › Areas (no icon or chart colour on the card) */}
      {c.photo ? <AttImg att={c.photo} alt={c.name} className="cph" /> : null}
      <h4>{c.name}</h4>
      <SortedToggle on={!!c.ready} name={c.name} onSet={(v) => patch(work ? BIZ_CATS_KEY : FIN_CATS_KEY, c.id, { ready: v, edited: new Date().toISOString() })} />
      <div>{(c.subs || []).length ? c.subs.map((s: string) => <span key={s} className="tag">{s}</span>) : <span className="mu">No sub-categories</span>}</div>
      {tag ? <div>{tag}</div> : null}
      {/* 🎯 its budget items and 🏪 vendors, each under a divider */}
      <CardLinks groups={[
        ['🎯 Budget items', budsIn(c.name, work, scope).map((b: any) => ({ id: b.id, name: b.name, pic: b.photo }))],
        ['🏪 Vendors', vensIn(c.name, work, scope).map((v: any) => ({ id: v.id, name: v.name, pic: v.logo }))],
      ]} />
      <small className="mu">{expenseCount} expense{expenseCount === 1 ? '' : 's'}</small>
    </>
    );
  };
  // ↪ ticked sub-categories moved under another category: off their own, onto it (its icon too), and what's filed under
  // them follows, on this side only (a personal and a business category can share a name)
  const moveSubs = (key: string, work: boolean, scope = '') => (moves: { from: any; sub: string }[], to: any) => {
    if (!moves.length) return;
    const now = new Date().toISOString();
    setKey(key, list(key).map((c: any) => {
      const out = moves.filter((m) => String(m.from.id) === String(c.id)).map((m) => m.sub);
      let n = out.length ? { ...c, subs: [].concat(c.subs || []).filter((x: string) => !out.includes(x)), edited: now } : c;
      if (String(c.id) === String(to.id)) {
        const subs: string[] = [].concat(n.subs || []), subIc = { ...(n.subIc || {}) };
        moves.forEach((m) => { if (!subs.some((x) => x.toLowerCase() === m.sub.toLowerCase())) subs.push(m.sub); if (m.from.subIc?.[m.sub] && !subIc[m.sub]) subIc[m.sub] = m.from.subIc[m.sub]; });
        n = { ...n, subs, subIc, edited: now };
      }
      return n;
    }));
    const pairs = moves.map((m) => [`${m.from.name}${SUB_SEP}${m.sub}`, `${to.name}${SUB_SEP}${m.sub}`] as const);
    const ren = (v: any) => pairs.reduce((acc, [a, b]) => renameCat(acc, a, b), String(v));
    setKey('exp', list('exp').map((r: any) => (r.cat && isWork(r) === work && scopeHasRow(r, scope) ? { ...r, cat: ren(r.cat) } : r)));
    setKey('bud', list('bud').map((r: any) => {
      if (work) return scopeHasRow(r, scope) && (r.catWork || (r.cat && isWork(r))) ? { ...r, ...(r.catWork ? { catWork: ren(r.catWork) } : {}), ...(r.cat && isWork(r) ? { cat: ren(r.cat) } : {}) } : r;
      return r.cat && !isWork(r) ? { ...r, cat: ren(r.cat) } : r;
    }));
    setKey('ven', list('ven').map((r: any) => (r.vcat && (work ? (r.share === 'Work' || r.share === 'Both' || bizIds(r).length > 0) && scopeHasRow(r, scope) : r.share !== 'Work') ? { ...r, vcat: ren(r.vcat) } : r)));
  };
  const onBizCategoryEdited = (before: any, after: any) => {
    if (!before.scope && !after.scope) { biz.onFinEdited(before, after); return; }
    const scope = String(before.scope || after.scope || '');
    if (!scope) return;
    const removed = [].concat(before.subs || []).filter((x: string) => ![].concat(after.subs || []).includes(x));
    const added = [].concat(after.subs || []).filter((x: string) => ![].concat(before.subs || []).includes(x));
    const renameSub = removed.length === 1 && added.length === 1;
    const rename = (value: any) => {
      let next = before.name !== after.name ? renameCat(value, before.name, after.name) : String(value || '');
      if (renameSub) next = renameCat(next, `${after.name}${SUB_SEP}${removed[0]}`, `${after.name}${SUB_SEP}${added[0]}`);
      return next;
    };
    setKey('exp', list('exp').map((r: any) => (isWork(r) && scopeHasRow(r, scope) && r.cat ? { ...r, cat: rename(r.cat) } : r)));
    setKey('bud', list('bud').map((r: any) => scopeHasRow(r, scope) ? {
      ...r,
      ...(r.catWork ? { catWork: rename(r.catWork) } : {}),
      ...(r.cat && isWork(r) ? { cat: rename(r.cat) } : {}),
    } : r));
    setKey('ven', list('ven').map((r: any) => (r.vcat && scopeHasRow(r, scope) ? { ...r, vcat: rename(r.vcat) } : r)));
  };
  const onBizCategoryAdded = (row: any) => { if (!row.scope) biz.onFinAdded(row); };
  const onBizCategoryDeleted = (row: any) => { if (!row.scope) biz.onFinDeleted(row); };
  const personalTag = (c: any) => (hasTwin(list, 'fin', c.name) ? <span className="tag" title="Editing it here also edits it in Lists › Areas">🔗 Linked with Lists › Areas</span> : null);
  // the selection bar (it also deletes): one emoji for all the ticked categories
  const bulkEmoji = (save: (c: any, icon: string) => void) => (rows: any[], clear: () => void) => (
    <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={() => { const v = window.prompt(`Emoji for ${rows.length} categor${rows.length === 1 ? 'y' : 'ies'} (leave empty to remove it)`); if (v === null) return; rows.forEach((c) => save(c, v.trim())); clear(); }}>😀 Set emoji</button>
  );
  const personal = (
    <>
      <Hint>
        These categories are used everywhere money is tagged: Expenses, Budgets and Vendors. Renaming a category also updates everything
        already filed under it. One that’s also an area (e.g. Work) stays the same in both.
      </Hint>
      <Crud
        k={FIN_CATS_KEY}
        empty="No categories — add one above."
        editable
        // ⠿ drag to reorder, as on the 💼 Business tab (dropdowns everywhere follow the order)
        reorderable
        onAdded={(r) => biz.onPersonalAdded('fin', r)}
        bulk={bulkEmoji((c, icon) => {
          const after = { ...c, icon, edited: new Date().toISOString() };
          patch(FIN_CATS_KEY, c.id, after);
          const t = catTxn(list, setKey);
          syncTwin(t.list, t.setKey, 'fin', c, after, S.ttRun);
        })}
        onOpen={(c) => setOpenCat({ c, work: false })} rowAct={openBtn((c) => setOpenCat({ c, work: false }))} galleryHide={['icon', 'color']}
        ownView={{ label: 'Indented', ic: '↳', first: true, render: (rows, act) => (
          <CatTree rows={rows} act={act} onReorder={(ids) => ids.forEach((id, i) => patch(FIN_CATS_KEY, id, { ord: i }))} onReady={(c, v) => patch(FIN_CATS_KEY, c.id, { ready: v, edited: new Date().toISOString() })} uses={(v) => usedIn(v, false)} onMoveSubs={moveSubs(FIN_CATS_KEY, false)} onOpen={(c) => setOpenCat({ c, work: false })} onSubIcon={(c, sub, icon) => patch(FIN_CATS_KEY, c.id, { subIc: subIconsWith(c, sub, icon), edited: new Date().toISOString() })} onSubs={(c, subs, moved) => {
            patch(FIN_CATS_KEY, c.id, { subs, edited: new Date().toISOString() });
            if (moved) { const t = catTxn(list, setKey); renameFinUses(t.list, t.setKey, `${c.name}${SUB_SEP}${moved[0]}`, `${c.name}${SUB_SEP}${moved[1]}`); }
          }} />
        ) }}
        extra={[{ l: 'Linked', ic: '🔗', cell: (c) => (hasTwin(list, 'fin', c.name) ? <span className="tag" title="Editing it here also edits it in Lists › Areas">🔗 Linked with Lists › Areas</span> : null) }]}
        confirmDelete="category"
        card={(c) => card(c, false, personalTag(c))}
        onEdited={(before, after) => {
          const t = catTxn(list, setKey);
          if (before.name !== after.name) renameFinUses(t.list, t.setKey, before.name, after.name);
          // the same category in Lists › Areas (e.g. Work) follows
          syncTwin(t.list, t.setKey, 'fin', before, after, S.ttRun);
          biz.onPersonalEdited('fin', before, after);
        }}
      />
    </>
  );
  const business = (
    <>
      <Hint>Shared categories remain available to every business and job. Choose a business or job to add categories just for it; renaming those updates only its expenses, budgets and vendors. Shared categories with a matching Business area stay linked.</Hint>
      <label style={{ maxWidth: 360 }}>Categories for
        <select value={businessCategoryScope} onChange={(e) => setBusinessCategoryScope(e.target.value)}>
          <option value="">🌐 Shared with all businesses</option>
          {list('biz').map((b: any) => <option key={b.id} value={String(b.id)}>🏢 {b.name}</option>)}
          {list('wk').map((j: any) => <option key={`wk:${j.id}`} value={`wk:${j.id}`}>{jobLabel(j)}</option>)}
        </select>
      </label>
      <Crud k={BIZ_CATS_KEY} empty="No business categories — add one." editable reorderable confirmDelete="category"
        filter={(c) => String(c.scope || '') === businessCategoryScope}
        defaults={{ scope: businessCategoryScope }}
        bulk={bulkEmoji((c, icon) => { const after = { ...c, icon, edited: new Date().toISOString() }; patch(BIZ_CATS_KEY, c.id, after); onBizCategoryEdited(c, after); })}
        onOpen={(c) => setOpenCat({ c, work: true })} rowAct={openBtn((c) => setOpenCat({ c, work: true }))} galleryHide={['icon', 'color']}
        ownView={{ label: 'Indented', ic: '↳', first: true, render: (rows, act) => (
          <CatTree rows={rows} act={act} onReorder={(ids) => ids.forEach((id, i) => patch(BIZ_CATS_KEY, id, { ord: i }))} onReady={(c, v) => patch(BIZ_CATS_KEY, c.id, { ready: v, edited: new Date().toISOString() })} uses={(v) => usedIn(v, true, businessCategoryScope)} onMoveSubs={moveSubs(BIZ_CATS_KEY, true, businessCategoryScope)} onOpen={(c) => setOpenCat({ c, work: true })} onSubIcon={(c, sub, icon) => patch(BIZ_CATS_KEY, c.id, { subIc: subIconsWith(c, sub, icon), edited: new Date().toISOString() })} onSubs={(c, subs) => {
            const after = { ...c, subs, edited: new Date().toISOString() };
            patch(BIZ_CATS_KEY, c.id, after);
            onBizCategoryEdited(c, after);
          }} />
        ) }}
        onAdded={onBizCategoryAdded} onEdited={onBizCategoryEdited} onDeleted={onBizCategoryDeleted}
        extra={[{ l: 'Linked', ic: '🔗', cell: (c) => biz.linked(!c.scope && !!biz.workTwin(c.name), 'Business areas') }]}
        card={(c) => card(c, true, biz.linked(!c.scope && !!biz.workTwin(c.name), 'Business areas'))} />
    </>
  );
  if (openCat) return <CategoryPage cat={openCat.c} kind={openCat.work ? '💼 Business category' : '🏷️ Finance category'} groups={financeGroups()} onBack={() => setOpenCat(null)} />;
  return <Tabbed label="👤 Personal" main={personal} more={[['💼 Business', business]]} />;
}

export const Debt = () => <SideTabs page={DebtSide} />;
/** 🗺️ Debt › Overview: what you owe and are owed, the net, instalments, how much is paid back, and each debt's progress. */
function DebtOverview({ debts }: { debts: any[] }) {
  const { list } = useStore();
  const cons = list('con');
  const owed = debts.filter((r: any) => !r.direction || r.direction === 'Owed'), lent = debts.filter((r: any) => r.direction === 'Lent');
  const bal = (rs: any[]) => sumOf(rs, 'bal');
  const monthly = (rs: any[]) => rs.filter((d) => !d.cleared).reduce((t: number, d: any) => { const a = +d.pay || 0; return t + (d.payType === 'Quarterly' ? a / 3 : d.payType === 'Yearly' ? a / 12 : d.payType === 'One-time' ? 0 : a); }, 0);
  const paidBack = owed.reduce((total, debt) => {
    const unpaid = debt.cleared ? debtBalance(debt, list('exp'), list('inc')) : +debt.bal || 0;
    return total + Math.max(0, (+debt.orig || 0) - unpaid);
  }, 0);
  const open = (rs: any[]) => rs.filter((d: any) => +d.bal > 0).sort((a: any, b: any) => +b.bal - +a.bal);
  const first = open(owed).filter((d: any) => +d.rate > 0).sort((a: any, b: any) => +b.rate - +a.rate)[0];
  const net = bal(lent) - bal(owed);
  const currentDate = today();
  const card = (title: string, rs: any[], empty: string, red?: boolean) => (
    <Card title={`${title} · ${money(bal(rs))}`}>
      {open(rs).length ? open(rs).map((d: any) => {
        const o = +d.orig || +d.bal || 0, paid = Math.max(0, o - (+d.bal || 0)), pct = o ? Math.min(100, Math.round((paid / o) * 100)) : 0;
        const who = cons.find((c: any) => String(c.id) === String(d.con));
        const deadlineStatus = debtDeadlineStatus(d.due, currentDate);
        return (
          <div key={d.id} className="debt-ov-row">
            <div className="debt-ov-top">
              <span className="withpic">{who?.photo ? <AttImg att={who.photo} alt="" className="logo" /> : null}<b>{d.name || who?.name || 'Debt'}</b>{+d.rate ? <small className="mu"> · {d.rate}% p.a.</small> : null}{d.gb ? <small className={'tag debt-gb' + (/bad/i.test(d.gb) ? ' bad' : '')}>{d.gb}</small> : null}</span>
              <b style={{ color: red ? 'var(--rd)' : undefined }}>{money(+d.bal || 0)}</b>
            </div>
            <span className="debt-ov-bar" title={`${pct}% paid back`}><i style={{ width: `${pct}%` }} /></span>
            <small className="mu">{pct}% paid back{o ? ` of ${money(o)}` : ''}{+d.pay ? ` · ${money(+d.pay)} ${String(d.payType || 'Monthly').toLowerCase()}` : ''}{deadlineStatus ? <> · <span className={d.due < currentDate ? 'debt-late' : undefined}>🎯 {d.due < currentDate ? 'was due' : 'due'} {fmtDate(d.due)} · {deadlineStatus}</span></> : null}</small>
          </div>
        );
      }) : <p className="mu" style={{ margin: 0 }}>{empty}</p>}
    </Card>
  );
  return (
    <>
      <Stats>
        <Stat l="💸 You owe" v={money(bal(owed))} c="var(--rd)" />
        <Stat l="🤝 Owed to you" v={money(bal(lent))} />
        <Stat l="⚖️ Net" v={money(net)} c={net >= 0 ? 'var(--ac)' : 'var(--rd)'} />
        <Stat l="🗓️ Instalments a month" v={money(monthly(owed))} />
        <Stat l="✅ Paid back so far" v={money(paidBack)} />
        {owed.some((d: any) => d.gb) ? <><Stat l="👍 Good debt" v={money(bal(owed.filter((d: any) => /good/i.test(String(d.gb || '')))))} /><Stat l="👎 Bad debt" v={money(bal(owed.filter((d: any) => /bad/i.test(String(d.gb || '')))))} c="var(--rd)" /></> : null}
      </Stats>
      {first ? <p className="debt-ov-tip">💡 Pay <b>{first.name || 'this debt'}</b> first: it has the highest interest ({first.rate}% p.a.).</p> : null}
      <div className="debt-ov">
        {card('💸 You owe', owed, 'Nothing owed 🎉', true)}
        {card('🤝 Owed to you', lent, 'Nobody owes you money.')}
      </div>
    </>
  );
}

function DebtSide({ side }: { side: Side }) {
  const { list, patch } = useStore();
  const [tab, setTab] = useState<'Owed' | 'Lent'>('Owed');
  const [status, setStatus] = useState<'Active' | 'History'>('Active');
  const inHistory = (r: any) => !!(r.arch || r.cleared) || (+r.orig > 0 && +r.bal === 0);
  const debts = list('debt').filter((r: any) => onSide(r, side) && !r.arch);
  const inTab = (r: any) => onSide(r, side) && (r.direction || 'Owed') === tab;
  const nameDebt = (r: any) => { if (!String(r.name || '').trim()) patch('debt', r.id, { name: debtName(r, list('con')) }); };
  const rows = debts.filter((r) => inTab(r) && !inHistory(r));
  const t = sumOf(rows, 'bal');
  const monthlyPayment = rows.reduce((total: number, debt: any) => {
    const amount = +debt.pay || 0;
    switch (debt.payType || 'Monthly') {
      case 'Quarterly': return total + amount / 3;
      case 'Yearly': return total + amount / 12;
      case 'One-time': return total;
      default: return total + amount;
    }
  }, 0);
  const oneTimePayments = sumOf(rows.filter((r: any) => r.payType === 'One-time'), 'pay');
  const history = status === 'History';
  const debtList = (
    <Crud
      key={`${side}-${status}`}
      k="debt"
      noAdd={history}
      empty={history ? 'No debt history yet.' : tab === 'Owed' ? 'No money owed yet.' : 'No money lent yet.'}
      editable
      confirmDelete="debt"
      filter={(r) => inHistory(r) === history && inTab(r)}
      titleSuffix={(r) => r.cleared ? <span className="tag">✓ Cleared</span> : r.arch ? <span className="tag">Archived</span> : inHistory(r) ? <span className="tag">Paid off</span> : null}
      rowAct={(r) => {
        const action = r.arch ? 'Restore' : 'Archive';
        const name = r.name || debtName(r, list('con'));
        return <>
          {!r.arch ? <button type="button" className="fclear" aria-label={`${r.cleared ? 'Reopen' : 'Mark as cleared'}: ${name}`} onClick={(e) => {
            e.stopPropagation();
            patch('debt', r.id, { cleared: !r.cleared, edited: new Date().toISOString() });
          }}>{r.cleared ? 'Reopen' : '✓ Mark as cleared'}</button> : null}
          <button type="button" className="x" title={action} aria-label={`${action} ${name}`} onClick={(e) => {
            e.stopPropagation();
            patch('debt', r.id, { arch: !r.arch, edited: new Date().toISOString() });
          }}>{r.arch ? '📤' : '🗄️'}</button>
        </>;
      }}
      defaults={{ ...sideDefaults(side), direction: tab }}
      onChange={(form, name) => {
        if (name !== 'name') return;
        const input = form.elements.namedItem('name') as HTMLInputElement;
        const budget = form.elements.namedItem('bud') as HTMLInputElement;
        budget.value = String(budgetNamed(input.value, list('bud'))?.id ?? '');
      }}
      onAdded={nameDebt}
      onEdited={(before, r) => {
        nameDebt(r);
        if (r.direction !== (before.direction || 'Owed')) setTab(r.direction);
      }}
      fieldTotals={{
        bal: (shown) => money(sumOf(shown, 'bal')),
        pay: (shown) => money(sumOf(shown.filter((r) => !r.cleared), 'pay')),
      }}
    />
  );
  return (
    <Tabbed
      label="🤝 Debts"
      before={[['🗺️ Overview', <DebtOverview key="ov" debts={debts} />]]}
      analytics={
        <>
          <Stats>
            <Stat l={tab === 'Owed' ? 'Total owed' : 'Total lent'} v={money(t)} c={tab === 'Owed' ? 'var(--rd)' : undefined} />
            <Stat l="Recurring payments (monthly equivalent)" v={money(monthlyPayment)} />
            <Stat l="One-time payments" v={money(oneTimePayments)} />
            <Stat l="Est. months at recurring rate" v={monthlyPayment ? Math.ceil(t / monthlyPayment) : '–'} />
          </Stats>
          <p className="mu" style={{ marginTop: 0, fontSize: 12 }}>The monthly equivalent converts yearly and quarterly payments; one-time payments are excluded from recurring estimates.</p>
        </>
      }
      main={
        <>
          <div className="sub" role="tablist" aria-label="Debt direction">
            {(['Owed', 'Lent'] as const).map((direction) => (
              <button key={direction} role="tab" aria-selected={tab === direction} className={tab === direction ? 'on' : ''} onClick={() => { setTab(direction); setStatus('Active'); }}>
                {direction === 'Owed' ? '💸 Owed' : '🤝 Lent'}
              </button>
            ))}
          </div>
          <div className="sub" role="tablist" aria-label="Debt status">
            {(['Active', 'History'] as const).map((view) => (
              <button key={view} type="button" role="tab" aria-selected={status === view} className={status === view ? 'on' : ''} onClick={() => setStatus(view)}>
                {view}
              </button>
            ))}
          </div>
          {debtList}
        </>
      }
    />
  );
}

export const Invest = () => <SideTabs page={InvestSide} />;
function InvestSide({ side }: { side: Side }) {
  const { list } = useStore();
  const [typePick, setTypePick] = useState('All');
  const rows = list('inv').filter((r: any) => onSide(r, side));
  const c = sumOf(rows, 'cost'), v = sumOf(rows, 'val');
  const byType = new Map<string, any[]>();
  rows.forEach((r: any) => {
    const t = invTypeLabel(r.type);
    if (!byType.has(t)) byType.set(t, []);
    byType.get(t)!.push(r);
  });
  const orderTypes = (a: string, b: string) => {
    const ia = INV_TYPES.indexOf(a), ib = INV_TYPES.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
  };
  const typesPresent = [...byType.keys()].sort(orderTypes);
  const detailLine = (r: any) => {
    const t = invTypeLabel(r.type);
    const parts = invTypeDetails(r);
    const gain = (+r.val || 0) - (+r.cost || 0);
    const pct = +r.cost > 0 ? ` (${gain >= 0 ? '+' : ''}${((gain / +r.cost) * 100).toFixed(1)}%)` : '';
    return (
      <span style={{ display: 'block', marginTop: 3 }}>
        <span className="tag" style={{ fontWeight: 600 }}>{INV_TYPE_ICONS[t] || '🧩'} {t}</span>
        {parts.map((p) => <span key={p} className="tag" style={{ background: 'transparent', border: '1px solid var(--bd)', color: 'var(--mu)' }}>{p}</span>)}
        {(+r.cost || +r.val) ? (
          <span className="tag" style={{ background: 'transparent', border: '1px solid var(--bd)', color: gain >= 0 ? 'var(--ac)' : 'var(--rd)' }}>
            {gain >= 0 ? '+' : ''}{money(gain)}{pct}
          </span>
        ) : null}
      </span>
    );
  };
  return (
    <Tabbed
      label="💹 Holdings"
      analytics={
        <>
          <Stats>
            <Stat l="Invested" v={money(c)} />
            <Stat l="Current value" v={money(v)} />
            <Stat l="Gain / loss" v={money(v - c)} c={v >= c ? 'var(--ac)' : 'var(--rd)'} />
          </Stats>
          <Card title="🧩 By type">
            {rows.length ? (
              <>
                <Pie title={v > 0 ? 'Current value by type' : 'Invested amount by type'} mode="pie" fmt={money} data={Object.fromEntries(typesPresent.map((t) => [`${INV_TYPE_ICONS[t] || ''} ${t}`.trim(), sumOf(byType.get(t)!, v > 0 ? 'val' : 'cost')]))} />
                <div className="tw" style={{ marginTop: 12 }}>
                  <table>
                    <thead><tr><th>Type</th><th style={{ textAlign: 'right' }}>Holdings</th><th style={{ textAlign: 'right' }}>Invested</th><th style={{ textAlign: 'right' }}>Current value</th><th style={{ textAlign: 'right' }}>Gain / loss</th></tr></thead>
                    <tbody>
                      {typesPresent.map((t) => {
                        const rs = byType.get(t)!;
                        const tc = sumOf(rs, 'cost'), tv = sumOf(rs, 'val'), g = tv - tc;
                        return (
                          <tr key={t}>
                            <td><button type="button" className="lk" onClick={() => setTypePick(t)}>{INV_TYPE_ICONS[t] || '🧩'} {t}</button></td>
                            <td style={{ textAlign: 'right' }}>{rs.length}</td>
                            <td style={{ textAlign: 'right' }}>{money(tc)}</td>
                            <td style={{ textAlign: 'right' }}>{money(tv)}</td>
                            <td style={{ textAlign: 'right', color: g >= 0 ? 'var(--ac)' : 'var(--rd)' }}>{g >= 0 ? '+' : ''}{money(g)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            ) : <p className="mu" style={{ margin: 0 }}>Add an investment to see its breakdown by type.</p>}
          </Card>
        </>
      }
      main={
        <>
          <div className="pills" style={{ marginBottom: 10 }}>
            {['All', ...INV_TYPES, ...typesPresent.filter((t) => !INV_TYPES.includes(t))].map((t) => {
              const n = t === 'All' ? rows.length : (byType.get(t)?.length || 0);
              return (
                <button key={t} type="button" className={typePick === t ? 'on' : ''} onClick={() => setTypePick(t)}>
                  {t === 'All' ? '🧩 All types' : `${INV_TYPE_ICONS[t] || '🏷️'} ${t}`}{n ? ` (${n})` : ''}
                </button>
              );
            })}
          </div>
          <Crud
            key={side}
            k="inv"
            filter={(r) => onSide(r, side) && (typePick === 'All' || invTypeLabel(r.type) === typePick)}
            defaults={{ ...sideDefaults(side), ...(typePick !== 'All' ? { type: typePick } : {}) }}
            underName={detailLine}
            notesUnderName
            empty={typePick === 'All' ? 'Nothing here yet.' : `No ${typePick} investments yet — add one below.`}
          />
        </>
      }
    />
  );
}

/* ---------- Money Out: every outflow in one list (expenses, debt repayments, donations, money lent, investments) ---------- */

const OUT_PERIODS = ['This month', 'Last month', 'This year', 'All time'] as const;
const inOutPeriod = (d: string, p: (typeof OUT_PERIODS)[number]) => {
  const now = new Date(), m = ym(ld(now));
  if (p === 'This month') return d.startsWith(m);
  if (p === 'Last month') return d.startsWith(ym(ld(new Date(now.getFullYear(), now.getMonth() - 1, 1))));
  if (p === 'This year') return d.startsWith(String(now.getFullYear()));
  return true;
};
export const MoneyOut = () => <SideTabs page={MoneyOutSide} />;
function MoneyOutSide({ side }: { side: Side }) {
  const { list } = useStore();
  const nav = useContext(NavCtx);
  const [period, setPeriod] = useState<(typeof OUT_PERIODS)[number]>('This month');
  const [kind, setKind] = useState<OutKind | 'All'>('All');
  const [calendar, setCalendar] = useState(false);
  const [q, setQ] = useState('');
  const debts = list('debt');
  const allOut = moneyOut({ exp: list('exp'), rfd: list('rfd'), debt: debts, inv: list('inv'), con: list('con') }, (id) => debts.find((d: any) => String(d.id) === String(id)))
    .filter((r) => onSide(r, side));
  const every = allOut.filter((r) => inOutPeriod(r.date, period));
  const toBank = useBankFlow();
  const { patch } = useStore();
  // 🔁 a transfer moves both accounts' balances as it's added, changed or deleted
  const moveBanks = (before: any, after: any) => applyBankDeltas(transferDeltas(before, after), list('bank'), patch);
  const [xfer, setXfer] = useState(false);
  // ↩️ Refund given always has its tab: refunds are added there
  const kinds = OUT_KINDS.filter((k) => k === 'Refund given' || every.some((r) => r.kind === k));
  const calendarOn = calendar && !xfer;
  const shownOut = calendarOn ? allOut : every;
  const shownKinds = calendarOn ? OUT_KINDS.filter((k) => k === 'Refund given' || allOut.some((r) => r.kind === k)) : kinds;
  const needle = q.trim().toLowerCase();
  const rows = shownOut.filter((r) => (kind === 'All' || r.kind === kind) && (!needle || `${r.name} ${r.to} ${r.cat || ''}`.toLowerCase().includes(needle)));
  const total = (rs: OutRow[]) => rs.reduce((a, r) => a + r.amt, 0);
  // 🥧 pie or bars, like Expenses; the rows behind a slice open in a list (named and paid to as an expense's are)
  const [chart, setChart] = useChartMode('moneyout', 'pie');
  const asRows = every.map((r) => ({ ...r, id: r.key, desc: r.name, merch: r.to }));
  const periodPick = (
    <div className="vtog" role="group" aria-label="Period">
      {OUT_PERIODS.map((p) => <button key={p} type="button" className={period === p ? 'on' : ''} aria-pressed={period === p} onClick={() => setPeriod(p)}>{p}</button>)}
    </div>
  );
  return (
    <Tabbed
      label="💸 Money Out"
      analytics={
        <>
          {periodPick}
          <Stats>
            <Stat l={`Money out · ${period.toLowerCase()}`} v={money(total(every))} c="var(--rd)" />
            {kinds.filter((k) => every.some((r) => r.kind === k)).map((k) => <Stat key={k} l={`${OUT_ICON[k]} ${k}`} v={money(total(every.filter((r) => r.kind === k)))} />)}
          </Stats>
          <div className="an-bar" style={{ marginTop: 12 }}><ChartModeToggle mode={chart} setMode={setChart} /></div>
          {every.length ? <>
            <div className="an-grid">
              <Breakdown mode={chart} title="💸 By type" rows={groupSum(asRows, (r) => `${OUT_ICON[r.kind as OutKind]} ${r.kind}`)} total={total(every)} />
              {side === '*' ? <Breakdown mode={chart} title="👥 Personal vs work" rows={groupSum(asRows, (r) => (bizIds(r).length ? `🏢 ${list('biz').find((b: any) => String(b.id) === bizIds(r)[0])?.name || 'Work'}` : r.share === 'Work' ? '💼 Work' : '👤 Personal'))} total={total(every)} /> : null}
              <Breakdown mode={chart} title="🏪 Top paid to" rows={groupSum(asRows, (r) => (r.merch ? '🏪 ' + r.merch : '❔ Not set'))} total={total(every)} />
            </div>
          </> : <Empty>No money out {period === 'All time' ? 'yet' : period.toLowerCase()}.</Empty>}
        </>
      }
      main={
        <>
          <Hint>Everything that left your pocket, in one place: expenses, refunds given, debt repayments, donations, money lent and investments. Add a refund you give a customer on the ↩️ Refund given tab; the rest are added where they’re kept, and Open takes you there.</Hint>
          <div className="cn" style={{ flexWrap: 'wrap', gap: 8 }}>
            {calendarOn ? null : periodPick}
            {!xfer ? <div className="vtog" role="group" aria-label="Money out view">
              <button type="button" className={calendar ? '' : 'on'} aria-pressed={!calendar} onClick={() => setCalendar(false)}>☰ Table</button>
              <button type="button" className={calendar ? 'on' : ''} aria-pressed={calendar} onClick={() => setCalendar(true)}>📅 Calendar</button>
            </div> : null}
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or paid to" aria-label="Search money out" style={{ maxWidth: 240 }} />
          </div>
          {(
            <div className="sub" role="tablist" aria-label="Type">
              {(['All', ...shownKinds] as const).map((k) => (
                <button key={k} role="tab" aria-selected={!xfer && kind === k} className={!xfer && kind === k ? 'on' : ''} onClick={() => { setXfer(false); setKind(k); }}>
                  {k === 'All' ? '🗂️ All' : `${OUT_ICON[k]} ${k}`} {calendarOn ? '' : ` (${k === 'All' ? every.length : every.filter((r) => r.kind === k).length})`}
                </button>
              ))}
              {/* 🔁 not money out (it's still yours), so not counted in All or any total */}
              <button role="tab" aria-selected={xfer} className={xfer ? 'on' : ''} onClick={() => setXfer(true)}>🔁 Transfer ({list('xfer').filter((r: any) => onSide(r, side)).length})</button>
            </div>
          )}
          {xfer ? (
            <>
              <Hint>Move your own money: from one bank account to another, or to and from 💵 Cash in hand (an ATM withdrawal is From your bank, To cash in hand). Both balances change; it isn’t money spent, so it’s in no total here.</Hint>
              <Crud key={`xfer-${side}`} k="xfer" filter={(r) => onSide(r, side)} defaults={sideDefaults(side)} empty="No transfers yet." addLabel="Add transfer" editable confirmDelete="transfer"
                fieldTotals={{ amt: (shown) => money(sumOf(shown, 'amt')) }}
                tableOrder={['date', 'from', 'to', 'amt', 'notes', 'share']} tableHide={['biz']}
                onAdded={(r) => moveBanks(null, r)} onEdited={(b, r) => moveBanks(b, r)} onDeleted={(r) => moveBanks(r, null)} />
            </>
          ) : calendarOn ? <FinanceCalendar flow="out" rows={rows.map((row) => ({
            key: row.key, date: row.date, amt: row.amt, name: row.name, detail: [row.kind, row.to].filter(Boolean).join(' · '),
          }))} label={kind === 'All' ? 'Money out' : kind} /> : kind === 'Refund given' ? (
            <Crud key={side} k="rfd" filter={(r) => onSide(r, side)} defaults={sideDefaults(side)} empty="No refunds given yet." addLabel="Add refund given" editable confirmDelete="refund"
              fieldTotals={{ amt: (shown) => money(sumOf(shown, 'amt')) }}
              tableOrder={['date', 'con', 'share', 'amt', 'pay', 'bank', 'notes']} tableHide={['biz', 'sale']}
              onAdded={(r) => toBank('rfd', null, r)} onEdited={(b, r) => toBank('rfd', b, r)} onDeleted={(r) => toBank('rfd', r, null)} />
          ) : rows.length ? (
            <div className="tw">
              <table>
                <thead><tr><th>Date</th><th>Type</th><th>What</th><th>Paid to</th><th style={{ textAlign: 'right' }}>Amount<div className="thtot">Total: {money(total(rows))}</div></th><th /></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.key}>
                      <td style={{ whiteSpace: 'nowrap' }}>{r.date ? fmtDate(r.date) : '—'}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>{OUT_ICON[r.kind]} {r.kind}</td>
                      <td>{r.name}{r.cat && r.kind !== 'Investment' ? <span className="mu"> · {r.cat}</span> : null}</td>
                      <td>{r.to || '—'}</td>
                      <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{money(r.amt)}</td>
                      <td><button type="button" className="fclear" title={`Open ${OUT_PAGE[r.kind][2]}`} onClick={() => (r.kind === 'Refund given' ? setKind('Refund given') : nav(OUT_PAGE[r.kind][0], OUT_PAGE[r.kind][1]))}>Open</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <Empty>{every.length ? 'Nothing matches.' : `No money out ${period === 'All time' ? 'yet' : period.toLowerCase()}.`}</Empty>}
        </>
      }
    />
  );
}

export { EarningsAnalytics as EarningAnalytics };
export { EarningsAnalytics as EarningsTabAnalytics };
