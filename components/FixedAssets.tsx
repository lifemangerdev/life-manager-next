'use client';
import { useStore } from '@/lib/store';
import { depreciation, isAsset, warrantyState } from '@/lib/assets';
import { fmtDate, money, today } from '@/lib/util';
import { Card, Stat, Stats } from './ui';

/**
 * 🏭 Fixed assets (Budget › Analytics): what your non-current assets cost, what they're worth now (book value), how much
 * they lose a month and this year (depreciation), and what keeping each working has cost (🔧 R&M expenses linked to it),
 * so buying (CapEx) and running costs stay apart.
 */
export function FixedAssets({ budgets }: { budgets: any[] }) {
  const { list } = useStore();
  const assets = budgets.filter(isAsset);
  if (!assets.length) return null;
  const t = today(), yStart = `${t.slice(0, 4)}-01-01`;
  const rmOf = (b: any) => list('exp').filter((e: any) => e.rm && String(e.rmFor) === String(b.id));
  const rows = assets.map((b) => {
    const d = depreciation(b), rm = rmOf(b), rmTotal = rm.reduce((a: number, e: any) => a + (+e.amt || 0), 0);
    // this year's depreciation: book value at 1 Jan (or when bought) less now
    const startBook = b.aDate && b.aDate > yStart ? d.cost : depreciation(b, yStart).book;
    return { b, d, rmTotal, thisYear: Math.max(0, startBook - d.book) };
  }).sort((a, b) => b.d.book - a.d.book);
  const live = rows.filter((r) => !r.d.disposed);
  const sum = (f: (r: (typeof rows)[number]) => number, rs = live) => rs.reduce((a, r) => a + f(r), 0);
  const cost = sum((r) => r.d.cost), book = sum((r) => r.d.book), rmAll = sum((r) => r.rmTotal, rows);
  return (
    <Card title={`🏭 Fixed assets (${live.length}${rows.length > live.length ? ` · ${rows.length - live.length} disposed` : ''})`}>
      <Stats>
        <Stat l="💰 Bought for (CapEx)" v={money(cost)} />
        <Stat l="📘 Book value now" v={money(book)} s={cost ? `${Math.round((book / cost) * 100)}% of cost` : undefined} />
        <Stat l="📉 Depreciation a month" v={money(sum((r) => r.d.perMonth))} s={`${money(sum((r) => r.thisYear))} so far this year`} />
        <Stat l="🔧 R&M on them" v={money(rmAll)} s={cost ? `${Math.round((rmAll / cost) * 100)}% of what they cost` : undefined} />
      </Stats>
      <div className="tw" style={{ marginTop: 8 }}>
        <table>
          <thead><tr><th>Asset</th><th>Bought</th><th>Cost</th><th>Book value</th><th>Depreciated</th><th>A month</th><th>🔧 R&M</th><th>Warranty</th><th>Condition</th></tr></thead>
          <tbody>
            {rows.map(({ b, d, rmTotal }) => (
              <tr key={b.id} style={d.disposed ? { opacity: 0.55 } : undefined}>
                <td className="tname"><b>{b.name || '—'}</b>{b.aTag ? <small className="mu"> · {b.aTag}</small> : null}{d.disposed ? <small className="mu"> · disposed {fmtDate(b.aDisposed)}{b.aSale ? ` for ${money(+b.aSale)}` : ''}</small> : null}</td>
                <td>{b.aDate ? fmtDate(b.aDate) : <span className="mu">—</span>}</td>
                <td>{money(d.cost)}</td>
                <td><b>{money(d.book)}</b></td>
                <td>{d.years || d.method === 'WDV' ? <span title={`${d.method}${d.years ? `, ${d.years} years` : ''}`}>{d.pct}%{d.done ? ' ✓' : ''}</span> : <span className="mu" title="Add its useful life (or a WDV rate) to depreciate it">—</span>}</td>
                <td>{d.perMonth ? money(d.perMonth) : <span className="mu">—</span>}</td>
                <td>{rmTotal ? money(rmTotal) : <span className="mu">—</span>}</td>
                <td>{warrantyState(b) ? <span className={warrantyState(b) === 'In warranty' ? '' : 'mu'}>{warrantyState(b) === 'In warranty' ? `🛡️ till ${fmtDate(b.aWarranty)}` : 'Expired'}</span> : <span className="mu">—</span>}</td>
                <td>{b.aCond || <span className="mu">—</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mu" style={{ fontSize: 12, margin: '8px 0 0' }}>Book value: cost less depreciation so far (straight line over its useful life down to its salvage value, or WDV at its % a year). 🔧 R&M: expenses marked Repairs &amp; Maintenance for that asset.</p>
    </Card>
  );
}
