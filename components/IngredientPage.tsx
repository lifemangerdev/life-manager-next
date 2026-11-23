'use client';
import { useState } from 'react';
import { useStore } from '@/lib/store';
import { dishMacros } from '@/lib/dishes';
import { Empty, FullView } from './ui';
import { AttImg } from './Crud';

/** 🥗 an ingredient's nutrition fields (on its budget item): per so many base units */
const MACROS: [string, string, string][] = [['nCal', '🔥 Calories', 'kcal'], ['nPro', '💪 Protein', 'g'], ['nCarb', '🍞 Carbs', 'g'], ['nFat', '🥑 Fats', 'g'], ['nFib', '🌾 Fiber', 'g']];
const DISH_OF: Record<string, string> = { nCal: 'cal', nPro: 'pro', nCarb: 'carb', nFat: 'fat', nFib: 'fib' };

/** A dish's ingredient link to this budget item ("bud:<id>@<amount>"), and its amount. */
const linkOf = (dish: any, id: any) => ([].concat(dish?.ingr || []) as string[]).find((s) => String(s).split('@')[0] === `bud:${id}`);
const amountIn = (dish: any, id: any) => { const l = linkOf(dish, id); return l && l.includes('@') ? l.split('@')[1] : ''; };
/** The dishes made with this ingredient. */
export const dishesWith = (dishes: any[], id: any) => dishes.filter((d) => !!linkOf(d, id));

/**
 * 🧺 An ingredient's page (Diet › Ingredient list): its 🥗 macro profile, to change right here, and the 🍲 dishes made
 * with it, each with how much it uses (changed here too), what that adds, ✕ to take it out, and ＋ to add it to another.
 */
export function IngredientPage({ id, onClose }: { id: any; onClose: () => void }) {
  const { list, patch } = useStore();
  const b = list('bud').find((x: any) => String(x.id) === String(id));
  const [adding, setAdding] = useState('');
  if (!b) return null;
  const unit = String(b.baseUnit || 'g');
  const now = () => new Date().toISOString();
  const setMacro = (k: string, v: string) => { if (String(b[k] ?? '') !== v) patch('bud', b.id, { [k]: v, edited: now() }); };
  const dishes = list('dish');
  const using = dishesWith(dishes, b.id).sort((a: any, z: any) => String(a.name || '').localeCompare(String(z.name || '')));
  const setAmount = (d: any, amt: string) => {
    const ingr = ([].concat(d.ingr || []) as string[]).map((s) => (String(s).split('@')[0] === `bud:${b.id}` ? `bud:${b.id}${amt ? `@${amt}` : ''}` : s));
    patch('dish', d.id, { ingr, edited: now() });
  };
  const takeOut = (d: any) => patch('dish', d.id, { ingr: ([].concat(d.ingr || []) as string[]).filter((s) => String(s).split('@')[0] !== `bud:${b.id}`), edited: now() });
  const addTo = (dishId: string) => {
    const d = dishes.find((x: any) => String(x.id) === dishId);
    if (!d || linkOf(d, b.id)) return;
    patch('dish', d.id, { ingr: [...([].concat(d.ingr || []) as string[]), `bud:${b.id}`], edited: now() });
    setAdding('');
  };
  // what one dish's amount of it adds: its share of the macros
  const adds = (d: any) => (+b.nPer > 0 && +amountIn(d, b.id) > 0 ? dishMacros({ ingr: [linkOf(d, b.id)] }, [b]) : null);
  const box = (k: string, ph: string, label: string) => (
    <input key={`${k}-${b[k] ?? ''}`} type="text" inputMode="decimal" defaultValue={String(b[k] ?? '')} placeholder={ph} aria-label={label}
      onBlur={(e) => setMacro(k, e.target.value.trim())} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} />
  );
  return (
    <FullView title={<span className="withpic">{b.photo ? <AttImg att={b.photo} alt="" className="logo" /> : '🧺'} {b.name || 'Ingredient'}</span>}
      meta={<span className="mu">🧺 Ingredient · {using.length} dish{using.length === 1 ? '' : 'es'}</span>} onClose={onClose}>
      <div className="card ingr-macros">
        <h3>🥗 Macro profile</h3>
        <p className="mu" style={{ margin: '0 0 8px', fontSize: 13 }}>What it has per so many {unit}. Dishes made with it work out their macros from this.</p>
        <label className="ingr-per">Per {box('nPer', '100', `Nutrition per (${unit})`)} {unit}</label>
        <div className="ingr-grid">
          {MACROS.map(([k, l, u]) => <label key={k}><span>{l}</span><span className="ingr-in">{box(k, '0', l)} <small className="mu">{u}</small></span></label>)}
        </div>
      </div>
      <div className="card">
        <div className="lbar" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0 }}>🍲 Dishes made with it <span className="mu">({using.length})</span></h3>
          <select aria-label="Add it to a dish" value={adding} onChange={(e) => addTo(e.target.value)}>
            <option value="">＋ Add to a dish…</option>
            {dishes.filter((d: any) => !linkOf(d, b.id)).sort((a: any, z: any) => String(a.name || '').localeCompare(String(z.name || ''))).map((d: any) => <option key={d.id} value={String(d.id)}>{d.name || 'Untitled dish'}</option>)}
          </select>
        </div>
        {using.length ? (
          <div className="tw"><table>
            <thead><tr><th>Dish</th><th>Amount used</th><th>Adds</th><th aria-label="Remove" /></tr></thead>
            <tbody>{using.map((d: any) => {
              const a = adds(d);
              return (
                <tr key={d.id}>
                  <td><span className="withpic">{d.photo ? <AttImg att={d.photo} alt="" className="logo" /> : '🍲'} {d.name || 'Untitled dish'}</span></td>
                  <td><span className="ingr-in"><input key={`${d.id}-${amountIn(d, b.id)}`} type="text" inputMode="decimal" defaultValue={amountIn(d, b.id)} placeholder="Amount" aria-label={`Amount of ${b.name} in ${d.name}`}
                    onBlur={(e) => { if (e.target.value.trim() !== amountIn(d, b.id)) setAmount(d, e.target.value.trim()); }} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} /> <small className="mu">{unit}</small></span></td>
                  <td className="mu" style={{ fontSize: 13 }}>{a ? MACROS.filter(([k]) => +b[k] > 0).map(([k, l, u]) => `${l.split(' ')[0]} ${(a as any)[DISH_OF[k]]}${u === 'g' ? ' g' : ''}`).join(' · ') : '—'}</td>
                  <td><button type="button" className="x" title="Take it out of this dish" aria-label={`Take ${b.name} out of ${d.name}`} onClick={() => takeOut(d)}>✕</button></td>
                </tr>
              );
            })}</tbody>
          </table></div>
        ) : <Empty>No dishes use it yet: ＋ Add to a dish, or pick it in a dish’s 🧺 Ingredients.</Empty>}
      </div>
    </FullView>
  );
}
