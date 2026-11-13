'use client';
import { ReactNode, useState } from 'react';
import { transferCash } from '@/lib/transfers';
import { balanceSheet, cashFlow, finYear, profitAndLoss } from '@/lib/accounts';
import { topCat } from '@/lib/categories';
import { bizIds, inBiz, tabBiz } from '@/lib/config';
import { useStore } from '@/lib/store';
import { ld, money, today } from '@/lib/util';
import { Card, Tabbed } from '../ui';
import { Hint } from '../Crud';
import { budgetOf } from './finance';

/** The periods a statement can cover; the Indian financial year runs April to March. */
function periodOf(p: string): [string, string, string] {
  const t = today(), d = new Date(t + 'T12:00'), y = d.getFullYear(), m = d.getMonth();
  const fy = finYear(t), lastFy = finYear(`${+fy.from.slice(0, 4) - 1}-06-01`);
  if (p === 'month') return [ld(new Date(y, m, 1)), t, 'This month'];
  if (p === 'last') return [ld(new Date(y, m - 1, 1)), ld(new Date(y, m, 0)), 'Last month'];
  if (p === 'quarter') { const q = Math.floor(m / 3) * 3; return [ld(new Date(y, q, 1)), t, 'This quarter']; }
  if (p === 'fy') return [fy.from, t, fy.label];
  if (p === 'lastfy') return [lastFy.from, lastFy.to, lastFy.label];
  if (p === 'year') return [`${y}-01-01`, t, String(y)];
  return ['', '', 'All time'];
}
const PERIODS: [string, string][] = [['month', 'This month'], ['last', 'Last month'], ['quarter', 'This quarter'], ['fy', 'This financial year'], ['lastfy', 'Last financial year'], ['year', 'This calendar year'], ['all', 'All time']];

const Row = ({ l, v, strong, sub, neg }: { l: ReactNode; v: number; strong?: boolean; sub?: boolean; neg?: boolean }) => (
  <tr className={(strong ? 'st-total' : '') + (sub ? ' st-sub' : '')}><td>{l}</td><td className={'st-v' + ((neg ? -v : v) < 0 ? ' st-neg' : '')}>{money(v)}</td></tr>
);

/** 📒 Statements for one side: all, personal (`''`) or a business's. */
function StatementsFor({ biz }: { biz: string }) {
  const { list } = useStore();
  const [p, setP] = useState('fy');
  const [from, to, label] = periodOf(p);
  const mine = (r: any) => biz === '*' || (biz ? inBiz(r, biz) : !bizIds(r).length);
  const buds = list('bud');
  const exps = list('exp').filter(mine), incs = list('inc').filter(mine), rfds = list('rfd').filter(mine);
  const bOf = (e: any) => budgetOf(e, buds);
  const pl = profitAndLoss(exps, incs, bOf, from, to, (e) => topCat(e.cat), rfds);
  const cf = cashFlow(exps, incs, bOf, from, to, rfds);
  // a bank account is a business's when it's marked for it, or is the business's own account
  const bankMine = (b: any) => biz === '*' || (biz ? bizIds(b).includes(biz) || list('biz').some((x: any) => String(x.id) === biz && String(x.bank) === String(b.id)) : b.share !== 'Work' && !bizIds(b).length);
  const cashInHand = transferCash(list('xfer').filter(mine)) + incs.filter((r) => r.pay === 'Cash').reduce((a, r) => a + (+r.amt || 0), 0) - exps.filter((r) => r.pay === 'Cash').reduce((a, r) => a + (+r.amt || 0), 0) - rfds.filter((r) => r.pay === 'Cash').reduce((a, r) => a + (+r.amt || 0), 0);
  const bs = balanceSheet({ banks: list('bank').filter(bankMine), cashInHand, debts: list('debt').filter(mine), invs: list('inv').filter(mine), exps: list('exp').filter(mine) });
  const business = !!biz && biz !== '*';
  return (
    <>
      <div className="an-bar" style={{ flexWrap: 'wrap', gap: 8 }}>
        <label style={{ maxWidth: 240 }}>Period<select value={p} onChange={(e) => setP(e.target.value)}>{PERIODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <span className="mu" style={{ fontSize: 13 }}>{label}{from ? ` · ${from} to ${to}` : ''}</span>
      </div>
      <div className="st-grid">
        <Card title={business ? '📈 Profit & loss' : '📈 Income & expenditure'}>
          <table className="st">
            <tbody>
              {pl.refundsGiven ? <>
                <Row l={business ? 'Sales' : 'Earnings'} v={pl.sales} />
                <Row l="Less: refunds given" v={-pl.refundsGiven} sub />
              </> : null}
              <Row l={business ? (pl.refundsGiven ? 'Net revenue' : 'Revenue') : 'Earnings'} v={pl.revenue} strong />
              {pl.cogs ? <>
                <tr><td colSpan={2} className="mu st-h">Less: cost of goods sold</td></tr>
                {pl.cogsLines.map(([l, v]) => <Row key={l} l={l} v={-v} sub />)}
                <Row l="Gross profit" v={pl.gross} strong />
              </> : null}
              <tr><td colSpan={2} className="mu st-h">Less: {business ? 'operating expenses' : 'expenses'}</td></tr>
              {pl.opexLines.length ? pl.opexLines.map(([l, v]) => <Row key={l} l={l} v={-v} sub />) : <tr><td colSpan={2} className="mu">None</td></tr>}
              {pl.refundsIn ? <Row l="Add back: refunds received" v={pl.refundsIn} sub /> : null}
              <Row l={business ? 'Operating profit' : 'After expenses'} v={pl.operating} strong />
              {pl.other ? <Row l="Add: other income" v={pl.other} sub /> : null}
              <Row l={business ? (pl.net >= 0 ? 'Net profit' : 'Net loss') : pl.net >= 0 ? 'Surplus (saved)' : 'Deficit (overspent)'} v={pl.net} strong />
            </tbody>
          </table>
          {pl.margin !== null ? <small className="mu">Net margin {pl.margin}% of {business ? 'revenue' : 'earnings'}.</small> : null}
        </Card>
        <Card title="💧 Cash flow">
          <table className="st">
            <tbody>
              {([['Running the day to day', 'operating', cf.operating], ['Investing', 'investing', cf.investing], ['Financing', 'financing', cf.financing]] as const).map(([l, k, v]) => (
                <FragmentRows key={k} title={l} lines={cf.lines[k]} total={v} />
              ))}
              <Row l="Net change in cash" v={cf.net} strong />
            </tbody>
          </table>
        </Card>
        <Card title="⚖️ Balance sheet (today)">
          <table className="st">
            <tbody>
              <tr><td colSpan={2} className="mu st-h">Assets</td></tr>
              <Row l="Bank balances" v={bs.bank} sub />
              <Row l="Cash in hand" v={bs.cashInHand} sub />
              <Row l="Money owed to you" v={bs.receivable} sub />
              <Row l="Current assets" v={bs.current} strong />
              <Row l={<>Investments (today’s value{bs.invGain ? `, ${bs.invGain > 0 ? '+' : ''}${money(bs.invGain)} on cost` : ''})</>} v={bs.investments} sub />
              <Row l="Assets bought (at cost)" v={bs.fixed} sub />
              <Row l="Non-current assets" v={bs.nonCurrent} strong />
              <Row l="Total assets" v={bs.assets} strong />
              <tr><td colSpan={2} className="mu st-h">Liabilities</td></tr>
              {bs.debtLines.length ? bs.debtLines.map(([l, v], i) => <Row key={l + i} l={l} v={v} sub />) : <tr><td colSpan={2} className="mu">No debts</td></tr>}
              <Row l="Short term" v={bs.shortDebt} sub />
              <Row l="Long term" v={bs.longDebt} sub />
              <Row l="Total liabilities" v={bs.liabilities} strong />
              <Row l={business ? 'Owner’s equity' : 'Net worth'} v={bs.equity} strong />
            </tbody>
          </table>
          <small className="mu">Assets {money(bs.assets)} = liabilities {money(bs.liabilities)} + {business ? 'equity' : 'net worth'} {money(bs.equity)}.</small>
        </Card>
      </div>
    </>
  );
}

function FragmentRows({ title, lines, total }: { title: string; lines: [string, number][]; total: number }) {
  return (
    <>
      <tr><td colSpan={2} className="mu st-h">{title}</td></tr>
      {lines.filter(([, v]) => v).map(([l, v]) => <Row key={l} l={l} v={v} sub />)}
      <Row l={`Net from ${title.toLowerCase()}`} v={total} strong />
    </>
  );
}

/** Finance › 📒 Statements: profit & loss, cash flow and the balance sheet, for everything, your personal side or each business. */
export function Statements() {
  const { list } = useStore();
  const bizs = tabBiz(list);
  return (
    <>
      <Hint>Worked out from your expenses, money in, banks, debts and investments, on a cash basis: something counts when the money moves. Each expense and money in has an 📒 Accounting head, worked out for you (a debt repayment, a budget’s direct cost, earnings…) or picked under More details, e.g. Asset purchase for equipment or Capital introduced for money you put into a business. Set a debt’s 📆 Due to split short and long term.</Hint>
      <Tabbed label="👤 Personal" before={[['🗂️ All', <StatementsFor key="all" biz="*" />]]} main={<StatementsFor key="life" biz="" />} more={bizs.map((b: any) => [`🏢 ${b.name}`, <StatementsFor key={b.id} biz={String(b.id)} />] as [string, ReactNode])} />
    </>
  );
}
