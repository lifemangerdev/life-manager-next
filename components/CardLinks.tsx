'use client';
import { AttImg } from './Crud';

/**
 * 🃏 What's linked to a category / area, on its gallery card: each kind under its own divider ("🎯 Budget items (3)",
 * "🏪 Vendors (2)"), as chips with their photo or logo; only kinds that have something.
 */
export function CardLinks({ groups, max = 8 }: { groups: [string, { id: any; name: string; pic?: any }[]][]; max?: number }) {
  const shown = groups.filter(([, xs]) => xs.length);
  if (!shown.length) return null;
  return (
    <div className="card-links">
      {shown.map(([label, xs]) => (
        <div key={label}>
          <div className="hdiv" role="separator"><span>{label} ({xs.length})</span></div>
          <div className="card-links-chips">
            {xs.slice(0, max).map((x) => <span key={x.id} className="tag withpic">{x.pic ? <AttImg att={x.pic} alt="" className="logo" /> : null}{x.name}</span>)}
            {xs.length > max ? <span className="mu"> +{xs.length - max} more</span> : null}
          </div>
        </div>
      ))}
    </div>
  );
}

/** ✅ Sorted / ☐ Not sorted yet, clicked right on a card (Ready? on categories and areas). */
export function SortedToggle({ on, onSet, name }: { on: boolean; onSet: (v: boolean) => void; name: string }) {
  return (
    <button type="button" className={'sorted-tog' + (on ? ' on' : '')} aria-pressed={on} aria-label={`${name}: ${on ? 'sorted' : 'not sorted yet'}`}
      title={on ? 'Sorted: click to undo' : 'Not sorted yet: click once it’s sorted'} onClick={(e) => { e.stopPropagation(); onSet(!on); }}>
      {on ? '✅ Sorted' : '☐ Not sorted'}
    </button>
  );
}
