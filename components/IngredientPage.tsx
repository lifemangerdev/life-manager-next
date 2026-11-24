'use client';
import { useState } from 'react';
import { useStore } from '@/lib/store';
import { dailyProtein, latestBodyWeight, dailyTargetShare } from '@/lib/dietProtein';
import { UNITS } from '@/lib/config';
import { dishMacros } from '@/lib/dishes';
import { Card, Empty, FullView } from './ui';
import { IngredientServingMacros, SERVING_FIELDS, servingAmount } from './IngredientServingMacros';
import { AttImg } from './Crud';
import { cleanHtml, JournalTemplateEditor } from './pages/planner';

/* ---------- 📄 Ingredient templates (like Words' templates): each ingredient's 📝 Notes start from one ---------- */
const THREE = '<ol><li><br></li><li><br></li><li><br></li></ol>';
export const ING_SECTIONS = ['BENEFITS', 'SIDE EFFECTS', 'HOW TO USE', 'HOW TO STORE', 'SUBSTITUTES', 'FACTS'];
export const DEFAULT_ING_TEMPLATE = '<h3>About</h3><p><br></p>' + ING_SECTIONS.map((x) => `<h3>${x}</h3>${THREE}`).join('');
/** The template an ingredient's notes start from: the one picked on it, else the ⭐ default, else the first (else the built-in). */
export const ingTplFor = (list: (k: string) => any[], b: any, id?: string) => {
  const ts = list('itpl');
  const t = ts.find((x: any) => String(x.id) === String(id ?? b?.itpl ?? '')) || ts.find((x: any) => x.def) || ts[0];
  return t?.html || DEFAULT_ING_TEMPLATE;
};

/** 📄 Diet › Ingredient list › Templates: several named templates (one ⭐ default) for ingredients' notes. */
export function IngredientTemplates() {
  const { list, add, patch, del: remove } = useStore();
  const ts = list('itpl');
  const [sel, setSel] = useState<string>(() => String((ts.find((x: any) => x.def) || ts[0])?.id ?? ''));
  const cur = ts.find((x: any) => String(x.id) === sel) || ts[0];
  const [ask, setAsk] = useState<null | 'new' | 'rename'>(null);
  const [name, setName] = useState('');
  const used = (t: any) => list('bud').filter((b: any) => String(b.itpl) === String(t.id)).length;
  const create = () => {
    const n = name.trim();
    if (!n) return;
    if (ask === 'rename' && cur) patch('itpl', cur.id, { name: n });
    else { const id = Date.now(); add('itpl', { id, name: n, html: cur?.html || DEFAULT_ING_TEMPLATE, def: !ts.length, created: new Date().toISOString() }); setSel(String(id)); }
    setAsk(null); setName('');
  };
  const makeDefault = (t: any) => ts.forEach((x: any) => { if (!!x.def !== (x.id === t.id)) patch('itpl', x.id, { def: x.id === t.id }); });
  const del = (t: any) => {
    remove('itpl', t.id);
    list('bud').filter((b: any) => String(b.itpl) === String(t.id)).forEach((b: any) => patch('bud', b.id, { itpl: '' }));
    const rest = ts.filter((x: any) => x.id !== t.id);
    if (t.def && rest[0]) patch('itpl', rest[0].id, { def: true });
    setSel(String(rest[0]?.id ?? ''));
  };
  return (
    <Card title="📄 Ingredient templates">
      <p className="mu" style={{ marginTop: 0, fontSize: 13 }}>An ingredient’s 📝 Notes (on its page) start from the template picked on it, else the ⭐ default. Add, remove or rename sections freely.</p>
      <div className="sub" role="tablist" aria-label="Ingredient templates" style={{ flexWrap: 'wrap' }}>
        {ts.map((t: any) => <button key={t.id} role="tab" aria-selected={cur?.id === t.id} className={cur?.id === t.id ? 'on' : ''} onClick={() => setSel(String(t.id))}>{t.def ? '⭐ ' : ''}{t.name} ({used(t)})</button>)}
        <button type="button" onClick={() => { setAsk('new'); setName(''); }}>＋ New template</button>
      </div>
      {ask ? (
        <div className="refadd" style={{ margin: '0 0 10px' }}>
          <input autoFocus value={name} aria-label="Template name" placeholder={ask === 'new' ? 'New template’s name, e.g. Spice' : 'Template name'} onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); create(); } else if (e.key === 'Escape') setAsk(null); }} />
          <button type="button" className="fclear" onClick={create}>{ask === 'new' ? 'Create' : 'Rename'}</button>
          <button type="button" className="x" aria-label="Cancel" onClick={() => setAsk(null)}>✕</button>
        </div>
      ) : null}
      {cur ? (
        <>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
            {cur.def ? <span className="tag">⭐ Default</span> : <button type="button" className="fclear" onClick={() => makeDefault(cur)}>⭐ Make default</button>}
            <button type="button" className="fclear" onClick={() => { setAsk('rename'); setName(cur.name); }}>✏️ Rename</button>
            {ts.length > 1 ? <button type="button" className="fclear" onClick={() => del(cur)}>✕ Delete</button> : null}
          </div>
          <JournalTemplateEditor key={cur.id} def={DEFAULT_ING_TEMPLATE} value={cur.html} onSave={(html) => patch('itpl', cur.id, { html, edited: new Date().toISOString() })} ph="Write this template…" />
        </>
      ) : <><p className="mu">The built-in template is used until you make your own:</p><JournalTemplateEditor key="builtin" def={DEFAULT_ING_TEMPLATE} value={DEFAULT_ING_TEMPLATE} onSave={(html) => add('itpl', { id: Date.now(), name: 'Ingredient', html: html || DEFAULT_ING_TEMPLATE, def: true, created: new Date().toISOString() })} ph="Write this template…" /></>}
    </Card>
  );
}

/** 🥗 an ingredient's nutrition fields (on its budget item): per so many base units */
const MACROS: [string, string, string][] = [['nCal', '🔥 Calories', 'kcal'], ['nPro', '💪 Protein', 'g'], ['nCarb', '🍞 Carbs', 'g'], ['nFat', '🥑 Fats', 'g'], ['nFib', '🌾 Fiber', 'g']];
const DISH_OF: Record<string, string> = { nCal: 'cal', nPro: 'pro', nCarb: 'carb', nFat: 'fat', nFib: 'fib' };

const OTHER = '__other';
/** 📏 a Base unit dropdown (the usual units and those already used), with ✏️ Other… to type a new one */
export function BaseUnitPick({ value, options, onPick, name = 'baseUnit', label, autoFocus }: { value: string; options: string[]; onPick?: (unit: string) => void; name?: string; label?: string; autoFocus?: boolean }) {
  const [typing, setTyping] = useState(false);
  const all = value && !options.includes(value) ? [...options, value] : options;
  if (typing) return <input autoFocus name={name} defaultValue="" placeholder="New unit, e.g. tbsp" aria-label={label || 'Base unit'}
    onBlur={(e) => { const u = e.currentTarget.value.trim(); if (u) onPick?.(u); else setTyping(false); }}
    onKeyDown={(e) => { if (e.key === 'Escape') setTyping(false); else if (e.key === 'Enter' && onPick) { e.preventDefault(); e.currentTarget.blur(); } }} />;
  return <select key={value} name={name} defaultValue={value} autoFocus={autoFocus} aria-label={label || 'Base unit'} style={{ width: 'auto' }}
    onChange={(e) => { const u = e.currentTarget.value; if (u === OTHER) setTyping(true); else onPick?.(u); }}>
    <option value="">— Not set</option>
    {all.map((u) => <option key={u} value={u}>{u}</option>)}
    <option value={OTHER}>✏️ Other…</option>
  </select>;
}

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
  const { S, list, patch } = useStore();
  const budgetItems = list('bud');
  const b = budgetItems.find((x: any) => String(x.id) === String(id));
  const [adding, setAdding] = useState('');
  const [editing, setEditing] = useState(false);
  if (!b) return null;
  const baseUnit = String(b.baseUnit ?? '').trim();
  const unit = baseUnit || 'g';
  const unitOptions = [...new Set([...UNITS, ...budgetItems.flatMap((item: any) =>
    [item.baseUnit, item.buyUnit].map((unit) => String(unit ?? '').trim()).filter(Boolean))])];
  const goals = S.macros || {};
  const targets: Record<string, number> = {
    nCal: +S.calGoal || 2000,
    nPro: dailyProtein(Number(goals.proteinPerKg), latestBodyWeight(list('wt')), Number(goals.mPro)),
    nCarb: Number(goals.mCarb),
    nFat: Number(goals.mFat),
    nFib: Number(goals.mFib),
  };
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
      meta={<span className="mu">🧺 Ingredient · {using.length} dish{using.length === 1 ? '' : 'es'}</span>} onClose={onClose} onEdit={editing ? undefined : () => setEditing(true)}>
      {editing && <button type="button" className="fclear" onClick={() => setEditing(false)}>Done editing</button>}
      <div className="card ingr-macros">
        <h3>🥗 Macro profile</h3>
        {editing ? <>
          <label className="ingr-per">Base unit
            <BaseUnitPick value={baseUnit} options={unitOptions} onPick={(u) => setMacro('baseUnit', u)} />
          </label>
        </> : <p className="mu">Base unit: {baseUnit || '—'}</p>}
        <p className="mu" style={{ margin: '0 0 8px', fontSize: 13 }}>What it has per so many {unit}. Dishes made with it work out their macros from this.</p>
        {editing ? <label className="ingr-per">Per {box('nPer', '100', `Nutrition per (${unit})`)} {unit}</label>
          : <p className="ingr-per">{Number(b.nPer) > 0 ? `Per ${b.nPer} ${unit}` : 'Nutrition amount not set'}</p>}
        <div className="ingr-grid">
          {MACROS.map(([k, l, u]) => {
            const value = b[k];
            const percent = Number(b.nPer) > 0 && value != null && value !== ''
              ? dailyTargetShare(Number(value), targets[k])
              : null;
            const proteinShare = k === 'nPro' ? percent : null;
            return <div className="ingr-field" key={k}>
              <span>{l}</span>
              <span className="ingr-value">
                {editing ? <span className="ingr-in">{box(k, '', l)} <small className="mu">{u}</small></span>
                  : <strong>{value == null || value === '' ? '—' : `${value} ${u}`}</strong>}
                {proteinShare && <small className="mu">({proteinShare} of daily protein target)</small>}
              </span>
              {k !== 'nPro' && <small className="mu">{percent ? `${percent} of daily target` : '— of daily target'}</small>}
            </div>;
          })}
        </div>
      </div>
      <Card title="Serving">
        {editing && baseUnit ? <div className="ingr-grid">
          {SERVING_FIELDS.map(([key, legacy, label]) => {
            const amount = servingAmount(b[key], b[legacy], baseUnit);
            return <label className="ingr-field" key={key}>{label} ({baseUnit})
              <input key={`${key}-${baseUnit}-${amount}`} name={key} type="number" min={0} step="any" defaultValue={amount ?? ''}
                onBlur={({ currentTarget }) => {
                  if (!currentTarget.validity.valid) {
                    currentTarget.value = String(amount ?? '');
                  } else if (currentTarget.value !== String(amount ?? '')) {
                    const next = currentTarget.value === '' ? null : Number(currentTarget.value);
                    patch('bud', b.id, { [key]: { amount: next, unit: baseUnit }, edited: now() });
                  }
                }}
                onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }} />
            </label>;
          })}
        </div> : <dl className="kv">
          {SERVING_FIELDS.map(([key, legacy, label]) => <div key={key}>
            <dt>{label}{baseUnit ? ` (${baseUnit})` : ''}</dt>
            <dd>{servingAmount(b[key], b[legacy], baseUnit) ?? '—'}</dd>
          </div>)}
        </dl>}
        {!baseUnit && <p className="mu">Set a Base unit to enter serving sizes.</p>}
        <IngredientServingMacros baseUnit={baseUnit} basis={b.nPer}
          servingSize={servingAmount(b.servingSize, b.servingSizeG, baseUnit)}
          maxServing={servingAmount(b.maxServing, b.maxServingG, baseUnit)}
          nutrients={MACROS.map(([key, label, unit]) => ({ key, label, unit, value: b[key] }))} />
      </Card>
      {/* 📝 its notes: a sheet that starts from its 📄 template (Ingredient list › Templates) */}
      <div className="card ingr-notes">
        <div className="lbar" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0 }}>📝 Notes</h3>
          {editing && list('itpl').length > 1 ? (
            <select aria-label="Its template" value={String((list('itpl').find((t: any) => String(t.id) === String(b.itpl)) || list('itpl').find((t: any) => t.def) || list('itpl')[0])?.id ?? '')}
              onChange={(e) => patch('bud', b.id, { itpl: e.target.value, edited: now() })} style={{ width: 'auto' }} title="The template its notes start from">
              {list('itpl').map((t: any) => <option key={t.id} value={String(t.id)}>📄 {t.def ? '⭐ ' : ''}{t.name}</option>)}
            </select>
          ) : null}
        </div>
        {editing ? <JournalTemplateEditor key={`${b.id}-${b.itpl || ''}`} def={ingTplFor(list, b)} value={b.ingHtml || ingTplFor(list, b)} ph="Notes about this ingredient…"
          labels={['Save notes', 'Notes saved ✓', '↺ Start from template', 'Back to the template ✓']}
          onSave={(html) => patch('bud', b.id, { ingHtml: html, edited: now() })} />
          : <div className="rt journal-content" dangerouslySetInnerHTML={{ __html: cleanHtml(b.ingHtml || ingTplFor(list, b)) }} />}
      </div>
      <div className="card">
        <div className="lbar" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0 }}>🍲 Dishes made with it <span className="mu">({using.length})</span></h3>
          {editing && <select aria-label="Add it to a dish" value={adding} onChange={(e) => addTo(e.target.value)}>
            <option value="">＋ Add to a dish…</option>
            {dishes.filter((d: any) => !linkOf(d, b.id)).sort((a: any, z: any) => String(a.name || '').localeCompare(String(z.name || ''))).map((d: any) => <option key={d.id} value={String(d.id)}>{d.name || 'Untitled dish'}</option>)}
          </select>}
        </div>
        {using.length ? (
          <div className="tw"><table>
            <thead><tr><th>Dish</th><th>Amount used</th><th>Adds</th>{editing && <th aria-label="Remove" />}</tr></thead>
            <tbody>{using.map((d: any) => {
              const a = adds(d);
              const amount = amountIn(d, b.id);
              return (
                <tr key={d.id}>
                  <td><span className="withpic">{d.photo ? <AttImg att={d.photo} alt="" className="logo" /> : '🍲'} {d.name || 'Untitled dish'}</span></td>
                  <td>{editing ? <span className="ingr-in"><input key={`${d.id}-${amount}`} type="text" inputMode="decimal" defaultValue={amountIn(d, b.id)} placeholder="Amount" aria-label={`Amount of ${b.name} in ${d.name}`}
                    onBlur={(e) => { if (e.target.value.trim() !== amountIn(d, b.id)) setAmount(d, e.target.value.trim()); }} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} /> <small className="mu">{unit}</small></span> : amount ? `${amount} ${unit}` : '—'}</td>
                  <td className="mu" style={{ fontSize: 13 }}>{a ? MACROS.filter(([k]) => +b[k] > 0).map(([k, l, u]) => `${l.split(' ')[0]} ${(a as any)[DISH_OF[k]]}${u === 'g' ? ' g' : ''}`).join(' · ') : '—'}</td>
                  {editing && <td><button type="button" className="x" title="Take it out of this dish" aria-label={`Take ${b.name} out of ${d.name}`} onClick={() => takeOut(d)}>✕</button></td>}
                </tr>
              );
            })}</tbody>
          </table></div>
        ) : <Empty>No dishes use this ingredient yet.</Empty>}
      </div>
    </FullView>
  );
}
