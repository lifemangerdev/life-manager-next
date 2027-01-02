'use client';
import { dayHorizon } from '@/lib/dayHorizon';
import { Fragment, FormEvent, useContext, useEffect, useRef, useState } from 'react';
import { NavCtx } from '@/lib/navigation';
import { attDB, photoDB, shrinkImage, useFullSrc, usePhotos, useStore } from '@/lib/store';
import { DAYS, money, moneyFine, fmtDate, fmtTime, fmtMins, ld, sumOf, today, todayName, weekDays, weekStartOf } from '@/lib/util';
import { budgetBaseUnitPrice } from '@/lib/baseUnitPrice';
import { Bar, Card, ChartModeToggle, Empty, FullView, ListOrAnalytics, Pie, Stat, Stats, Tabbed, useChartMode } from '../ui';
import { AttImg, chipValues, copyAtt, Crud, LinkText, SearchPick, setChipValues, setFieldValue, ThreeTick } from '../Crud';
import { EXER_NOTES, fmtWater, MUSCLES, WATER_GOAL, WORKOUT_PHASES } from '@/lib/config';
import { dailyProtein, latestBodyWeight, dailyTargetShare } from '@/lib/dietProtein';
import { MEAL_SLOTS, mealTimeFromTracker } from '@/lib/meals';
import { COOL_DOWN, EVERY_DAY, compareWorkoutOrder, fitnessCategory, moveWorkoutExercise, muscleFamily, muscleHeat, onDay, repeatedExercises } from '@/lib/workout';
import { BulkMeal } from '../BulkMeal';
import { dishesWith, IngredientPage, IngredientTemplates } from '../IngredientPage';
import { DISH_INGR_CAT, dishCost, dishMacros, foodsOf, hasFoodIngredientMark, ingrFromDish, newIngrFromDish, mealCost, mealQty, newDishes, planJoins, planLines, planSlotMacros, planText, renameInPlan } from '@/lib/dishes';
import { fmtDur, minsOf, RUN_KEY, startTimerFor } from './timer';
import { PROD_CATS_KEY, prodCatNames } from '@/lib/categories';
import { isSleepEntry, sleepReport } from '@/lib/sleep';
import { stepsByDay } from '@/lib/healthConnect';
import { askHave, budHave, budNeed, stockText } from '@/lib/budstock';
import { ListExport } from '../ListExport';
import { HealthConnectTab } from '../HealthConnectTab';
import { useGroupedRowDrag } from '../GroupedRowDrag';

// Common diet types; Eggetarian and Jain are widely used in India
const DIET_TYPES = [
  'No restriction (Omnivore)', 'Flexitarian', 'Vegetarian', 'Lacto-vegetarian', 'Ovo-vegetarian', 'Eggetarian', 'Jain', 'Pescatarian',
  'Vegan', 'Keto', 'Low-carb', 'Paleo', 'Mediterranean', 'Gluten-free', 'Diabetic-friendly',
];

// daily macro goals in the diet plan, and the meal fields that count towards them
const MACROS: [string, string, string, string][] = [['carb', 'Carbs', '🍞', 'mCarb'], ['pro', 'Protein', '💪', 'mPro'], ['fib', 'Fiber', '🌾', 'mFib'], ['fat', 'Fats', '🥑', 'mFat']];

export const splitList = (v: any) => [...new Set(String(v ?? '').split(',').map((x) => x.trim()).filter(Boolean))];
const MEAL_COUNT_FIELDS = [
  ['main', 'Number of main meals per day'],
  ['mini', 'Number of mini/small meals per day'],
] as const;

/** Diet › Diet type: diet type, what to avoid, and daily goals, which today's meals are compared with. */
export function DietGoals() {
  const { S, list, setKey } = useStore();
  const weight = latestBodyWeight(list('wt'));
  const [editing, setEditing] = useState(false);
  const goal = +S.calGoal || 2000;
  const macros = S.macros || {};
  const mealCounts = S.mealCounts || {};
  const rate = Number(macros.proteinPerKg) || 0;
  const [draftRate, setDraftRate] = useState('');
  const protein = dailyProtein(rate, weight, Number(macros.mPro));
  const allergens = [].concat(S.allergens || []), avoid = [].concat(S.avoidFoods || []);
  if (!editing) return (
    <>
      <dl className="kv">
        <div><dt>🥗 Diet type</dt><dd>{S.dtype || '—'}</dd></div>
        {MEAL_COUNT_FIELDS.map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{mealCounts[key] ?? '—'}</dd></div>)}
        <div><dt>⚠️ Allergic to</dt><dd>{allergens.join(', ') || '—'}</dd></div>
        <div><dt>🚫 Foods to avoid</dt><dd>{avoid.join(', ') || '—'}</dd></div>
        <div><dt>🔥 Daily calorie goal</dt><dd>{goal} kcal</dd></div>
        <div><dt>👟 Daily step goal</dt><dd>{S.stepGoal || 10000} steps</dd></div>
        <div><dt>💧 Daily water target</dt><dd>{fmtWater(+S.waterGoal || WATER_GOAL)}</dd></div>
        <div><dt>💪 Protein per kg of body weight</dt><dd>{rate > 0 ? `${rate} g/kg` : '—'}</dd></div>
        {MACROS.map(([, l, i, g]) => (
          <div key={g}><dt>{i} {g === 'mPro' ? 'Daily protein' : l}</dt>
            <dd>{g === 'mPro' ? (protein ? `${protein} g` : rate > 0 && !weight ? 'Log your weight to calculate' : '—') : macros[g] ? `${macros[g]} g` : '—'}</dd>
          </div>
        ))}
      </dl>
      <button type="button" className="btn" onClick={() => { setDraftRate(rate > 0 ? String(rate) : ''); setEditing(true); }}>✏️ Edit</button>
    </>
  );
  return (
        <form
          onSubmit={(e: FormEvent<HTMLFormElement>) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            setKey('calGoal', +fd.get('g')! || 2000);
            setKey('dtype', String(fd.get('dtype') || ''));
            setKey('mealCounts', Object.fromEntries(MEAL_COUNT_FIELDS.map(([key]) => {
              const value = fd.get(key);
              return [key, value === '' ? null : Number(value)];
            })));
            const dailyMacros = Object.fromEntries(MACROS.map(([, , , g]) => [g, Number(fd.get(g)) || 0]));
            setKey('macros', { ...macros, ...dailyMacros, mPro: fd.has('mPro') ? dailyMacros.mPro : Number(macros.mPro) || 0, proteinPerKg: Number(draftRate) || 0 });
            setKey('stepGoal', +(fd.get('stepGoal') as string) || 10000);
            // 💧 asked in litres; kept in ml (the water logger works from it)
            setKey('waterGoal', Math.round((+(fd.get('waterGoal') as string) || WATER_GOAL / 1000) * 1000));
            setKey('allergens', splitList(fd.get('allergens')));
            setKey('avoidFoods', splitList(fd.get('avoid')));
            setEditing(false);
          }}
        >
          <label>
            🥗 Diet type
            <select name="dtype" defaultValue={S.dtype || ''}>
              <option value="">Select…</option>
              {DIET_TYPES.map((d) => <option key={d}>{d}</option>)}
            </select>
          </label>
          {MEAL_COUNT_FIELDS.map(([key, label]) => (
            <label key={key}>{label}
              <input name={key} type="number" min={0} step={1} defaultValue={mealCounts[key] ?? ''} />
            </label>
          ))}
          <label>⚠️ Allergic to<input name="allergens" defaultValue={[].concat(S.allergens || []).join(', ')} placeholder="e.g. Peanuts, Shellfish (separate with commas)" /></label>
          <label>🚫 Foods to avoid<input name="avoid" defaultValue={[].concat(S.avoidFoods || []).join(', ')} placeholder="e.g. Sugar, Deep-fried food" /></label>
          <label>🔥 Daily calorie goal<input type="number" name="g" defaultValue={goal} /></label>
          <label>👟 Daily step goal<input type="number" name="stepGoal" min={0} step={500} defaultValue={S.stepGoal || 10000} /></label>
          <label>💧 Daily water target (litres)<input type="number" name="waterGoal" min={0.5} max={10} step={0.25} defaultValue={(+S.waterGoal || WATER_GOAL) / 1000} /></label>
          <label>💪 Protein per kg of body weight (g/kg)
            <input name="proteinPerKg" type="number" min={0} step="any" value={draftRate} onChange={(e) => setDraftRate(e.target.value)} />
          </label>
          <fieldset className="macro-goals">
            <legend>🧮 Daily macros (grams)</legend>
            {MACROS.map(([, l, i, g]) => (
              g === 'mPro' && Number(draftRate) > 0
                ? <div key={g}>{i} Daily protein <output>{weight ? `${dailyProtein(Number(draftRate), weight, 0)} g/day (${weight} kg × ${draftRate} g/kg)` : 'Log your weight to calculate'}</output></div>
                : <label key={g}>{i} {g === 'mPro' ? 'Daily protein' : l}<input type="number" name={g} min={0} step="any" defaultValue={macros[g] || ''} placeholder="g / day" /></label>
            ))}
          </fieldset>
          <div className="modal-act">
            <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={() => setEditing(false)}>Cancel</button>
            <button className="btn">Save</button>
          </div>
        </form>
  );
}

export function Diet() {
  return <Tabbed label="🍽️ Today" main={<DietToday />} more={[['🌅 Tomorrow', <DietTomorrow key="tomorrow" />], ['🍴 Food logger', <FoodLogger key="log" />], ['💧 Water', <WaterLogger key="water" />], ['🗓️ Meal planner', <MealPlanner key="plan" />], ['🍲 Dishes', <Dishes key="dishes" />], ['🧺 Ingredient list', <IngredientList key="ingredients" />], ['🥗 Diet type', <Card key="type" title="🥗 Diet type and goals"><DietGoals /></Card>]]} />;
}

/** 🧺 Diet › Ingredient list: budget items filed under a Grocery sub-category. */
function IngredientList() {
  const { S, list, patch } = useStore();
  const proteinGoal = dailyProtein(Number(S.macros?.proteinPerKg), latestBodyWeight(list('wt')), Number(S.macros?.mPro));
  // 🧺 an ingredient opened as its page: its macro profile and the dishes made with it
  const [openId, setOpenId] = useState<any>(null);
  // 🧺 the ingredients, or 📄 the templates their notes start from
  const [tab, setTab] = useState<'list' | 'tpl'>('list');
  const [showInfo, setShowInfo] = useState(true);
  // what ⬇️ PDF / PNG draws: the table, list or cards on screen
  const cardsRef = useRef<HTMLElement | null>(null);
  const setBox = (el: HTMLElement | null) => { cardsRef.current = el; };
  // ▦ Gallery (the cards), ☰ Table or ¶ List, remembered
  const [view, setViewState] = useState<'gallery' | 'table' | 'list'>('gallery');
  useEffect(() => { try { const v = localStorage.getItem('lifemgr-ingr-view'); if (v === 'table' || v === 'list') setViewState(v); } catch {} }, []);
  const setView = (v: 'gallery' | 'table' | 'list') => { setViewState(v); try { localStorage.setItem('lifemgr-ingr-view', v); } catch {} };
  const brandsNow = (b: any): string[] => [...new Set(([] as any[]).concat(b.curBrand ?? []).map((x) => String(x ?? '').trim()).filter(Boolean))];
  const vendorLogo = (n: string) => list('ven').find((v: any) => String(v.name || '').trim().toLowerCase() === n.toLowerCase() && v.logo)?.logo;
  // the pieces each view (▦ Gallery, ☰ Table, ¶ List) shows an ingredient with
  const amountOf = (item: any) => {
    const quantity = +item.qty || 0, buyQty = +item.buyQty || 0, unit = String(item.buyUnit || '').trim();
    return buyQty || unit ? `${quantity > 1 ? `${quantity} × ` : ''}${buyQty || ''}${unit ? ` ${unit}` : ''}`.trim() : quantity ? String(quantity) : '';
  };
  const pic = (item: any, className = 'diet-ingredient-photo') => (item.photo ? <AttImg att={item.photo} alt={item.name || 'Ingredient'} className={className} />
    : <span className={`${className} diet-ingredient-placeholder`} aria-hidden="true">🧺</span>);
  // 🏷️ the brand it's bought in now (its Budget item's Current version brands), with the vendor's logo when there is one
  const brandTags = (item: any) => (brandsNow(item).length ? <span className="diet-ingredient-brand">{brandsNow(item).map((n) => {
    const logo = vendorLogo(n);
    return <small key={n} className="tag">{logo ? <AttImg att={logo} alt="" className="diet-ingredient-logo" /> : '🏷️'} {n}</small>;
  })}</span> : null);
  // 📦 its stock (as on its Budget card: tap to say how many you have)
  const stockBtn = (item: any) => (
    <button type="button" className={'fclear bc-stock xkeep' + (item.stock ? ' in' : ' out')} title="How many you have: tap to change"
      aria-label={`Stock of ${item.name || 'this ingredient'}: ${item.stock ? 'in stock' : 'out of stock'}, ${stockText(item)}`}
      onClick={() => { const ch = askHave(item); if (ch) patch('bud', item.id, { ...ch, edited: new Date().toISOString() }); }}>
      {item.stock ? '🟢 In stock' : '🔴 Out of stock'} · {stockText(item)}
    </button>
  );
  // ✅ Tried? (shown with Info on)
  const triedBox = (item: any) => (
    <label className="diet-ingredient-tried">
      <input type="checkbox" checked={item.ingredientTried === true} aria-label={`Tried ${item.name || 'this ingredient'}?`}
        onChange={(event) => patch('bud', item.id, { ingredientTried: event.target.checked })} />
      Tried?
    </label>
  );
  const macroText = (item: any, field: string, unit: string) => { const v = macroValue(item, field); return v === null ? '—' : `${v} ${unit}`; };
  const perText = (item: any) => { const bu = String(item.baseUnit ?? '').trim(); return !bu ? 'Base unit not set' : Number(item.nPer) > 0 ? `${item.nPer} ${bu}` : 'Nutrition amount not set'; };
  const openBtn = (item: any) => <button type="button" className="diet-ingredient-open xkeep" onClick={() => setOpenId(item.id)} title={`Open ${item.name || 'this ingredient'}`}>{item.name || 'Untitled item'}</button>;
  const tabs = <div className="sub" role="tablist" aria-label="Ingredient list"><button role="tab" aria-selected={tab === 'list'} className={tab === 'list' ? 'on' : ''} onClick={() => setTab('list')}>🧺 Ingredients</button><button role="tab" aria-selected={tab === 'tpl'} className={tab === 'tpl' ? 'on' : ''} onClick={() => setTab('tpl')}>📄 Templates</button></div>;
  // 🧺 Grocery sub-categories, plus budget items tagged (or given a product category) as a food ingredient
  const groceries = list('bud').filter((item: any) => !item.arch && (hasFoodIngredientMark(item) || [item.cat, item.catWork].some((value) => {
    const parts = String(value || '').split(/[›>]/).map((part) => part.trim()).filter(Boolean);
    return parts.length > 1 && parts.at(-1)?.toLowerCase() === 'grocery';
  }))).sort((a: any, b: any) => (+a.ord || 0) - (+b.ord || 0) || String(a.name || '').localeCompare(String(b.name || '')));
  // Sort by the saved amounts displayed on the cards.
  const [q, setQ] = useState('');
  const [sortBy, setSortByState] = useState('');
  useEffect(() => { try { setSortByState(localStorage.getItem('lifemgr-ingr-sort') || ''); } catch {} }, []);
  const setSortBy = (v: string) => { setSortByState(v); try { localStorage.setItem('lifemgr-ingr-sort', v); } catch {} };
  const macroValue = (item: any, field: string) => {
    const saved = item[field];
    const value = saved == null || String(saved).trim() === '' ? NaN : Number(saved);
    return Number.isFinite(value) && value >= 0 ? value : null;
  };
  const shown = groceries.filter((b: any) => !q.trim() || q.trim().toLowerCase().split(/\s+/).every((w) => String(b.name || '').toLowerCase().includes(w)))
    .slice().sort((a: any, b: any) => (sortBy === 'az' ? String(a.name || '').localeCompare(String(b.name || '')) : sortBy ? (macroValue(b, sortBy) ?? -1) - (macroValue(a, sortBy) ?? -1) : 0));
  if (tab === 'tpl') return <>{tabs}<IngredientTemplates /></>;

  return <>{tabs}<Card title="🧺 Grocery ingredients">
    {groceries.length ? (
      <div className="lbar" style={{ gap: 8, margin: '0 0 10px', flexWrap: 'wrap' }}>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="🔎 Search ingredients…" aria-label="Search ingredients" style={{ flex: '1 1 200px' }} />
        <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} aria-label="Sort ingredients" style={{ width: 'auto' }}>
          <option value="">↕️ My order</option>
          <option value="nPro">💪 Protein (high to low)</option>
          <option value="nCarb">🍞 Carbs (high to low)</option>
          <option value="nFat">🥑 Fats (high to low)</option>
          <option value="nFib">🌾 Dietary fiber (high to low)</option>
          <option value="az">🔤 A–Z</option>
        </select>
        <div className="vtog" role="group" aria-label="View">
          {([['gallery', '▦', 'Gallery'], ['table', '☰', 'Table'], ['list', '¶', 'List']] as const).map(([v, i, l]) => <button key={v} type="button" className={view === v ? 'on' : ''} aria-pressed={view === v} onClick={() => setView(v)}>{i} {l}</button>)}
        </div>
        <button type="button" className="fclear" aria-label="Ingredient nutrition info" aria-pressed={showInfo} onClick={() => setShowInfo((visible) => !visible)}>
          Info {showInfo ? 'on' : 'off'}
        </button>
        {/* ⬇️ the ingredients shown (search and sort as set): rows for Excel / CSV / Google Sheets, the cards with photos for PDF / PNG */}
        <ListExport title="Ingredient list" root={() => cardsRef.current} image sheet={() => ({
          name: 'Ingredients',
          head: ['Name', 'Current brand', 'Category', 'Base unit', 'Nutrition per', 'Calories (kcal)', 'Protein (g)', 'Carbs (g)', 'Fats (g)', 'Fiber (g)', 'Stock', 'Have', 'Need', 'Tried', 'Dishes'],
          rows: shown.map((b: any) => [b.name || '', brandsNow(b).join(', '), b.cat || b.catWork || '', String(b.baseUnit ?? '').trim(), +b.nPer > 0 ? +b.nPer : '',
            ...INGREDIENT_MACROS.map(([k]) => macroValue(b, k) ?? ''), b.stock ? 'In stock' : 'Out of stock', budHave(b), budNeed(b),
            b.ingredientTried ? 'Yes' : 'No', dishesWith(list('dish'), b.id).map((d: any) => d.name).join(', ')]),
        })} />
      </div>
    ) : null}
    {groceries.length && !shown.length ? <Empty>No ingredients match “{q.trim()}”.</Empty> : null}
    {!groceries.length ? <Empty>No grocery ingredients yet. In Budget, file an item under a Grocery sub-category or tag it “food ingredient”.</Empty> : (
      // ☰ Table: a row each, the macros as columns (with Info on)
      view === 'table' ? <div className="tw diet-ingredient-table" ref={setBox}><table>
        <thead><tr><th>Photo</th><th>Name</th><th>Current brand</th><th>Amount</th>
          {showInfo ? <><th>Per</th>{INGREDIENT_MACROS.map(([k, l, u]) => <th key={k} style={{ textAlign: 'right' }}>{l} ({u})</th>)}</> : null}
          <th>Stock</th>{showInfo ? <th>Tried?</th> : null}<th>Dishes</th></tr></thead>
        <tbody>{shown.map((item: any) => <tr key={item.id}>
          <td>{pic(item, 'diet-ingredient-thumb')}</td>
          <td>{openBtn(item)}</td>
          <td>{brandTags(item) || <span className="mu">—</span>}</td>
          <td>{amountOf(item) || <span className="mu">—</span>}</td>
          {showInfo ? <><td className="mu">{perText(item)}</td>{INGREDIENT_MACROS.map(([k, , u]) => <td key={k} style={{ textAlign: 'right' }}>{macroText(item, k, u)}</td>)}</> : null}
          <td>{stockBtn(item)}</td>
          {showInfo ? <td>{triedBox(item)}</td> : null}
          <td>{dishesWith(list('dish'), item.id).length || <span className="mu">—</span>}</td>
        </tr>)}</tbody>
      </table></div>
      // ¶ List: a line each, with its macros in a line under the name (with Info on)
      : view === 'list' ? <div className="card lines diet-ingredient-lines" ref={setBox}>{shown.map((item: any) => <div className="line" key={item.id}>
          {pic(item, 'line-pic')}
          <div className="line-body">
            <span className="line-t">{openBtn(item)} {amountOf(item) ? <small className="mu">{amountOf(item)}</small> : null}</span>
            {brandTags(item)}
            {showInfo ? <span className="line-m">{Number(item.nPer) > 0 && String(item.baseUnit ?? '').trim() ? `Per ${perText(item)}` : perText(item)} · {INGREDIENT_MACROS.map(([k, l, u]) => `${l} ${macroText(item, k, u)}`).join(' · ')}</span> : null}
          </div>
          <div className="diet-ingredient-actions">{stockBtn(item)}{showInfo && triedBox(item)}</div>
        </div>)}</div>
      // ▦ Gallery: the cards
      :       <div className="diet-ingredients" ref={setBox}>
        {shown.map((item: any) => {
          const amount = amountOf(item);
          const used = dishesWith(list('dish'), item.id).length;
          const baseUnit = String(item.baseUnit ?? '').trim();
          return <div className="diet-ingredient-entry" key={item.id}>
            <button type="button" className={showInfo ? 'diet-ingredient diet-ingredient-with-nutrition xkeep' : 'diet-ingredient xkeep'} onClick={() => setOpenId(item.id)} title={`Open ${item.name || 'this ingredient'}: its macro profile and the dishes made with it`}>
              {pic(item)}
              <span className="diet-ingredient-name">
                <span className="diet-ingredient-heading">
                  <span>{item.name || 'Untitled item'}</span>
                  {amount ? <small className="mu">{amount}</small> : null}
                  {used ? <small className="mu">🍲 {used} dish{used === 1 ? '' : 'es'}</small> : null}
                </span>
                {brandTags(item)}
              </span>
              {showInfo && (
                <span className="diet-ingredient-nutrition">
                  <strong>Per (macros)</strong> <small className="mu">{!baseUnit ? 'Base unit not set' : Number(item.nPer) > 0 ? `${item.nPer} ${baseUnit}` : 'Nutrition amount not set'}</small>
                  <span className="diet-ingredient-macros">
                    {INGREDIENT_MACROS.map(([field, label, unit]) => {
                      // a saved value always shows (0 too), even before its base unit / amount is set
                      const value = macroValue(item, field);
                      const proteinShare = field === 'nPro' && value !== null && Number(item.nPer) > 0 ? dailyTargetShare(value, proteinGoal) : null;
                      return <span className="diet-ingredient-macro" key={field}>
                        <span className="mu">{label}</span>
                        <strong>{value === null ? '—' : `${value} ${unit}`}
                          {proteinShare && <> <small className="mu">({proteinShare} of daily protein target)</small></>}
                        </strong>
                      </span>;
                    })}
                  </span>
                </span>
              )}
            </button>
            {/* 📦 its stock (as on its Budget card: tap to say how many you have); ✅ Tried? only with Info on (the Base unit is changed on the ingredient's page) */}
            <div className="diet-ingredient-actions">
              {stockBtn(item)}
              {showInfo && triedBox(item)}
            </div>
          </div>;
        })}
      </div>
    )}
    {openId != null ? <IngredientPage id={openId} onClose={() => setOpenId(null)} /> : null}
  </Card></>;
}

const INGREDIENT_MACROS = [
  ['nCal', 'Calories', 'kcal'], ['nPro', 'Protein', 'g'], ['nCarb', 'Carbs', 'g'],
  ['nFat', 'Fats', 'g'], ['nFib', 'Fiber', 'g'],
];

const DISH_FIGS = ['cal', 'carb', 'pro', 'fib', 'fat'];
/** Adds any names not in the Dishes list yet. */
/** 🛒 The photo of the budget item with this name (a Diet item picked as a food), if it has one. */
export const budgetPhoto = (list: (k: string) => any[], name: any) => {
  const n = String(name || '').trim().toLowerCase();
  return n ? list('bud').find((b: any) => !b.arch && b.photo && String(b.name || '').trim().toLowerCase() === n)?.photo : undefined;
};

function useAddDishes() {
  const { list, add } = useStore();
  // a new dish named after a budget item (e.g. a Diet item picked in the Food logger) takes its photo too
  return (names: any[], from: any = {}) => newDishes(names, list('dish')).forEach(async (name, i) => {
    const id = Date.now() + 20 + i, pic = budgetPhoto(list, name);
    add('dish', { id, name, created: new Date().toISOString(), ...Object.fromEntries(DISH_FIGS.filter((n) => from[n]).map((n) => [n, from[n]])), ...(pic ? { photo: await copyAtt(pic, `dish-${id}-photo`) } : {}) });
  });
}

/** 🍴 Meals eaten: picking a dish fills in its calories and macros, and a new name joins Dishes. */
export function FoodLogger() {
  const { S, list } = useStore();
  const addDishes = useAddDishes();
  // ⏱️ the meal's time from the Time Tracker: picking Dinner (or changing the date) takes when that day's "Dinner" timer
  // started; a time you've typed yourself stays
  const fromTracker = (form: HTMLFormElement, name: string) => {
    if (name !== 'meal' && name !== 'date') return;
    const el = form.elements as any;
    const at = mealTimeFromTracker(list('tt'), S[RUN_KEY], String(el.date?.value || today()), String(el.meal?.value || ''));
    const box = el.time as HTMLInputElement | undefined;
    if (!at || !box || form.dataset.ttTouched === '1') return;
    const unsure = box.parentElement?.querySelector('.unsure-tick input') as HTMLInputElement | null;
    if (box.disabled && unsure?.checked) unsure.click();
    setTimeout(() => { setFieldValue(box, at); form.dataset.ttTime = at; }, 0);
  };
  // the picked dishes' figures added up; a figure you've changed by hand stays
  const fill = (form: HTMLFormElement, name: string) => {
    fromTracker(form, name);
    if (name === 'time' && (form.elements as any).time?.value !== form.dataset.ttTime) form.dataset.ttTouched = '1';
    if (name !== 'food') return;
    const el = form.elements as any, picked = chipValues(form, 'food').map((n) => n.trim().toLowerCase());
    const auto = JSON.parse(form.dataset.dishFigs || '{}');
    const dishes = list('dish').filter((x: any) => picked.includes(String(x.name || '').trim().toLowerCase()));
    // 🔢 each dish counted as many times as eaten (its ×)
    const times = (d: any) => mealQty({ fqty: el.namedItem('fqty')?.value || '' }, d.name);
    DISH_FIGS.forEach((n) => {
      const box = el.namedItem(n);
      if (!box || (box.value && box.value !== auto[n])) return;
      // a dish's own figure, else what its ingredients' nutrition adds up to
      const total = Math.round(dishes.reduce((a: number, d: any) => a + (+d[n] || (dishMacros(d, list('bud')) as any)?.[n] || 0) * times(d), 0) * 10) / 10;
      auto[n] = total ? String(total) : '';
      setFieldValue(box, auto[n]);
    });
    form.dataset.dishFigs = JSON.stringify(auto);
    // 🥦 healthy or unhealthy from the picked dishes (any unhealthy one makes the meal unhealthy); one you've picked stays
    const hs = dishes.map((d: any) => d.health).filter(Boolean);
    const want = hs.includes('🔴 Unhealthy') ? '🔴 Unhealthy' : hs.length && hs.length === dishes.length ? '🟢 Healthy' : '';
    const radios = [...form.querySelectorAll<HTMLInputElement>('input[type=radio][name=health]')];
    const now = radios.find((x) => x.checked)?.value || '';
    if (want && (!now || now === form.dataset.autoHealth) && now !== want) { radios.find((x) => x.value === want)?.click(); form.dataset.autoHealth = want; }
  };
  // a dish only takes the meal's figures when it's the only one in it
  const toDishes = (r: any) => { const foods = foodsOf(r); addDishes(foods, foods.length === 1 ? r : {}); takePhoto(r); };
  // saved with no time ("Not sure"): the Time Tracker's, if that day has one for this meal
  const timeLater = (r: any) => { if (r.time) return; const at = mealTimeFromTracker(list('tt'), S[RUN_KEY], r.date, r.meal); if (at) patch('meal', r.id, { time: at }); };
  // 🛒 a meal without a photo of its own takes the photo of the first budget item in it
  const { patch } = useStore();
  const takePhoto = async (r: any) => {
    if (r.photo) return;
    const pic = foodsOf(r).map((n) => budgetPhoto(list, n)).find(Boolean);
    if (pic) patch('meal', r.id, { photo: await copyAtt(pic, `meal-${r.id}-photo`) });
  };
  // each day apart; the macros are worked out for Today's totals, not shown on each meal
  const ranges = dayHorizon(S.prof?.dayHorizon);
  const mealOptionLabel = (label: string) => {
    const range = ranges.find((period) => period.label === label);
    return range ? `${label} (${fmtTime(range.start)}–${fmtTime(range.end)})` : label;
  };
  return <ListOrAnalytics list={<Crud k="meal" fieldPatch={{ meal: { optionLabel: mealOptionLabel } }} bulk={(rows, clear) => <BulkMeal rows={rows} onDone={clear} />} dayBreak="date" tableOrder={['*', 'time']} duplicable dupSameName dupReset={{ date: today(), time: (() => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; })() }} hideCols={['carb', 'pro', 'fib', 'fat']} empty="Log your first meal." editable confirmDelete="meal" extra={[costCol((m) => mealCost(m, list('dish'), list('bud')))]} onChange={fill} onAdded={(r) => { toDishes(r); timeLater(r); }} onEdited={(_, r) => toDishes(r)} />} analytics={<FoodAnalytics />} />;
}

/** 📊 Food logger analytics, for a period: totals, meal times, homemade vs outside, what you eat most, and calories day by day. */
const FOOD_PERIODS = [
  ['yesterday', 'Yesterday'],
  ['this-week', 'This week'],
  ['last-week', 'Last week'],
  ['this-month', 'This month'],
  ['last-month', 'Last month'],
  ['365', 'Last year'],
  ['all', 'All time'],
] as const;
type FoodPeriod = typeof FOOD_PERIODS[number][0];

function foodPeriodBounds(period: FoodPeriod, date: string): [from: string, before?: string] {
  const current = new Date(date + 'T12:00');
  const monthStart = (offset: number) => ld(new Date(current.getFullYear(), current.getMonth() + offset, 1));
  switch (period) {
    case 'yesterday': {
      const y = new Date(date + 'T12:00');
      y.setDate(y.getDate() - 1);
      const yd = ld(y);
      return [yd, date];
    }
    case 'this-week': return [weekStartOf(date)];
    case 'last-week': {
      const before = weekStartOf(date);
      const start = new Date(before + 'T12:00');
      start.setDate(start.getDate() - 7);
      return [ld(start), before];
    }
    case 'this-month': return [monthStart(0)];
    case 'last-month': return [monthStart(-1), monthStart(0)];
    case '365':
      current.setDate(current.getDate() - 364);
      return [ld(current)];
    case 'all': return [''];
  }
}
export function FoodAnalytics() {
  const { S, list } = useStore();
  const [per, setPerState] = useState<FoodPeriod>('this-month');
  useEffect(() => { try { const saved = FOOD_PERIODS.find(([key]) => key === localStorage.getItem('lifemgr-food-an')); if (saved) setPerState(saved[0]); } catch {} }, []);
  const setPer = (v: FoodPeriod) => { setPerState(v); try { localStorage.setItem('lifemgr-food-an', v); } catch {} };
  const [mode, setMode] = useChartMode('meal');
  const t = today(), [from, before] = foodPeriodBounds(per, t);
  const meals = list('meal').filter((m: any) => m.date && m.date <= t && m.date >= from && (!before || m.date < before));
  const dates = [...new Set(meals.map((m: any) => m.date))].sort();
  const kcal = sumOf(meals, 'cal'), goal = +S.calGoal || 2000;
  const cost = meals.reduce((a: number, m: any) => a + mealCost(m, list('dish'), list('bud')).cost, 0);
  const count = (key: (m: any) => string[]) => { const o: Record<string, number> = {}; meals.forEach((m: any) => key(m).forEach((k) => { if (k) o[k] = (o[k] || 0) + 1; })); return o; };
  const byMeal = count((m) => [m.meal || 'Other']);
  const bySource = count((m) => [m.source || 'Not said']);
  const byHealth = count((m) => [
    m.health === '🟢 Healthy' ? 'Healthy' : m.health === '🔴 Unhealthy' ? 'Unhealthy' : 'Unclassified',
  ]);
  const byFood = count((m) => foodsOf(m));
  const kcalBy = (key: (m: any) => string) => { const o: Record<string, number> = {}; meals.forEach((m: any) => { const k = key(m); if (+m.cal) o[k] = (o[k] || 0) + +m.cal; }); return o; };
  const macro = (n: string) => Math.round(sumOf(meals, n));
  // calories day by day (the last 31 days of the period at most), oldest first, against the daily goal
  const shownDays = dates.slice(-31), perDay = kcalBy((m) => m.date), top = Math.max(goal, ...shownDays.map((d) => perDay[d] || 0), 1);
  return (
    <>
      <div className="lbar" style={{ justifyContent: 'space-between', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
        <div className="sub" role="radiogroup" aria-label="Period" style={{ margin: 0 }}>
          {FOOD_PERIODS.map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={per === k} className={per === k ? 'on' : ''} onClick={() => setPer(k)}>{l}</button>)}
        </div>
        <ChartModeToggle mode={mode} setMode={setMode} />
      </div>
      {!meals.length ? <Empty>No meals logged in this period.</Empty> : <>
        <Stats>
          <Stat l="Meals logged" v={meals.length} s={`on ${dates.length} day${dates.length === 1 ? '' : 's'}`} />
          <Stat l="Calories a day" v={`${Math.round(kcal / Math.max(dates.length, 1)).toLocaleString('en-IN')} kcal`} s={`goal ${goal.toLocaleString('en-IN')} kcal`} />
          <Stat l="Homemade" v={`${Math.round(((bySource.Homemade || 0) / meals.length) * 100)}%`} s={`${bySource.Outside || 0} from outside`} />
          {cost ? <Stat l="Food cost" v={money(cost)} s={`${money(cost / Math.max(dates.length, 1))} a day`} /> : null}
          <Stat l="Protein · carbs · fat" v={`${macro('pro')} · ${macro('carb')} · ${macro('fat')} g`} />
        </Stats>
        <div className="pie-grid">
          <Card><Pie title="🍽️ Meals by meal time" data={byMeal} mode={mode} /></Card>
          <Card><Pie title="🥦 Healthy vs Unhealthy" data={byHealth} mode={mode}
            colors={{ Healthy: 'var(--gn)', Unhealthy: 'var(--rd)', Unclassified: 'var(--mu)' }} /></Card>
          <Card><Pie title="🍳 Homemade or outside" data={bySource} mode={mode} /></Card>
          <Card><Pie title="🥗 What you eat most (times)" data={byFood} mode="bar" /></Card>
          {kcal ? <Card><Pie title="🔥 Calories by meal time" data={kcalBy((m) => m.meal || 'Other')} mode={mode} fmt={(v) => `${Math.round(v).toLocaleString('en-IN')} kcal`} /></Card> : null}
        </div>
        {kcal ? (
          <Card title={`📅 Calories day by day${dates.length > 31 ? ' (last 31 days logged)' : ''}`}>
            <div className="food-days">
              {shownDays.map((d) => {
                const v = Math.round(perDay[d] || 0);
                return <div key={d} className="hb-row cnt" title={`${fmtDate(d)}: ${v} kcal`}>
                  <span className="hb-l">{fmtDate(d)}</span>
                  <span className="hb-track"><i style={{ width: `${(v / top) * 100}%`, background: v > goal ? 'var(--rd)' : 'var(--s1)' }} /></span>
                  <span className="hb-v"><b>{v.toLocaleString('en-IN')}</b> <small className="mu">kcal</small></span>
                </div>;
              })}
            </div>
            <p className="mu" style={{ margin: '8px 0 0', fontSize: 12 }}>Red: over your daily goal of {goal.toLocaleString('en-IN')} kcal.</p>
          </Card>
        ) : null}
      </>}
    </>
  );
}

/** 🍲 The dishes you eat. Renaming one follows through to the Food logger and Meal planner. */
export function Dishes() {
  // 🥗 the macros worked out from the ingredients' nutrition, filled in as ingredients change (a figure you typed stays)
  const fillDishMacros = (form: HTMLFormElement) => {
    const el = form.elements as any, auto = JSON.parse(form.dataset.ingrFigs || '{}');
    const m = dishMacros({ ingr: new FormData(form).getAll('ingr').map(String) }, list('bud'));
    if (!m) return;
    (['cal', 'pro', 'carb', 'fat', 'fib'] as const).forEach((n) => {
      const box = el.namedItem(n);
      if (!box || (box.value && box.value !== auto[n])) return;
      auto[n] = m[n] ? String(m[n]) : '';
      setFieldValue(box, auto[n]);
    });
    form.dataset.ingrFigs = JSON.stringify(auto);
  };
  const { S, list, add, patch, setKey } = useStore();
  const same = (a: any, b: any) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  // 🧺 "Is it an ingredient also?": ticked, the dish gets (or keeps) an ingredient in the Ingredient list (one with its name
  // already there is linked, not doubled) that follows its name, photo and macros; unticked or deleted, they're unlinked (both kept)
  const ingredientFollow = async (d: any, newPhoto = true) => {
    const now = new Date().toISOString();
    let linked = list('bud').filter((b: any) => String(b.fromDish) === String(d.id));
    if (!d.isIngr) { linked.forEach((b: any) => patch('bud', b.id, { fromDish: '', edited: now })); return; }
    if (!linked.length) {
      const twin = list('bud').find((b: any) => !b.arch && !b.fromDish && same(b.name, d.name) && /grocer/i.test(String(b.cat || '')));
      if (!twin) {
        const id = Date.now() + 6;
        add('bud', { ...newIngrFromDish(d, id, now), photo: await copyAtt(d.photo, `bud-${id}-photo`) });
        return;
      }
      linked = [twin];
    }
    for (const b of linked) {
      patch('bud', b.id, { ...ingrFromDish(d, b), fromDish: d.id, cat: b.cat || DISH_INGR_CAT, ...(d.photo && (newPhoto || !b.photo) ? { photo: await copyAtt(d.photo, `bud-${b.id}-photo`, b.photo) } : {}), edited: now });
    }
  };
  const ingredientUnlink = (d: any) => list('bud').filter((b: any) => String(b.fromDish) === String(d.id)).forEach((b: any) => patch('bud', b.id, { fromDish: '' }));
  const [openId, setOpenId] = useState<string | null>(null);
  const [showDishMacros, setShowDishMacros] = useState(false);
  const crudApi = useRef<any>(null);
  const dish = openId ? list('dish').find((d: any) => String(d.id) === openId) : null;
  const meals = dish ? list('meal').filter((m: any) => foodsOf(m).some((n) => same(n, dish.name)))
    .sort((a: any, b: any) => `${b.date || ''} ${b.time || ''}`.localeCompare(`${a.date || ''} ${a.time || ''}`)) : [];
  const spending = dish ? list('exp').filter((e: any) => String(e.dish || '') === String(dish.id) || same(e.desc, dish.name))
    .sort((a: any, b: any) => String(b.date || '').localeCompare(String(a.date || ''))) : [];
  const spent = spending.reduce((n: number, e: any) => n + (+e.amt || 0), 0);
  const estimate = dish ? dishCost(dish, list('bud')) : { cost: 0, missing: [] as string[] };
  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 8 }}>
        <button type="button" className="fclear" aria-pressed={showDishMacros} onClick={() => setShowDishMacros((v) => !v)}>
          {showDishMacros ? '🙈 Hide macros on cards' : '🧮 Show macros on cards'}
        </button>
      </div>
      <Crud k="dish" onChange={fillDishMacros} empty="No dishes yet: add one, or log or plan a meal." editable confirmDelete="dish" galleryHide={showDishMacros ? [] : ['cal', 'pro', 'carb', 'fat', 'fib']} extra={[costCol((d) => dishCost(d, list('bud')))]} onOpen={(d) => setOpenId(String(d.id))} controller={(api) => { crudApi.current = api; }} onAdded={(r) => { if (r.isIngr) ingredientFollow(r); }} onDeleted={ingredientUnlink} onEdited={(before, r) => {
        if (r.isIngr || before.isIngr) ingredientFollow(r, !before.isIngr || JSON.stringify(before.photo ?? null) !== JSON.stringify(r.photo ?? null));
        if (same(before.name, r.name)) return;
        list('meal').filter((m: any) => foodsOf(m).some((x) => same(x, before.name))).forEach((m: any) => patch('meal', m.id, { food: foodsOf(m).map((x) => (same(x, before.name) ? r.name : x)) }));
        if (S.mealPlan) setKey('mealPlan', renameInPlan(S.mealPlan, before.name, r.name));
      }} />
      {dish ? <FullView title={<span className="withpic">{dish.photo ? <AttImg att={dish.photo} alt="" className="logo" /> : '🍲'} {dish.name}</span>} meta={[].concat(dish.mtype || []).concat(dish.cuisine || []).filter(Boolean).join(' · ') || 'Dish'} onClose={() => setOpenId(null)} onEdit={() => { crudApi.current?.edit(dish); setOpenId(null); }}>
        <Stats>
          <Stat l="🍴 Times eaten" v={meals.length} />
          <Stat l="🕒 Last eaten" v={meals[0]?.date ? fmtDate(meals[0].date) : '—'} s={meals[0]?.time || undefined} />
          <Stat l="💸 Spent in Finance" v={money(spent)} s={`${spending.length} linked expense${spending.length === 1 ? '' : 's'}`} />
          <Stat l="🧺 Ingredient estimate" v={moneyFine(estimate.cost, 2)} s={estimate.missing.length ? `Price or quantity missing: ${estimate.missing.join(', ')}` : 'Per serving'} />
        </Stats>
        <section style={{ marginTop: 24 }}>
          <h2>🧺 Ingredients</h2>
          {(() => {
            const ings = ([].concat(dish.ingr || []) as string[]).map((s) => {
              const [key, amt] = String(s).split('@');
              const id = key.replace('bud:', '');
              const b = list('bud').find((x: any) => String(x.id) === id);
              return b ? { b, amt: amt || '' } : null;
            }).filter(Boolean) as { b: any; amt: string }[];
            return ings.length ? <div className="tw"><table><thead><tr><th>Name</th><th>Value</th><th>Base unit</th><th>Base unit price</th></tr></thead><tbody>{ings.map(({ b, amt }) => <tr key={b.id}><td>{b.name || '—'}</td><td>{amt || '—'}</td><td>{b.baseUnit || '—'}</td><td>{(() => { const v = budgetBaseUnitPrice(b); if (v === null) return '—'; const a = +amt; const total = a > 0 ? a * v : v; return <>{money(total)}{a > 0 ? <small className="mu"> {a} × {money(v)}</small> : null}</>; })()}</td></tr>)}</tbody></table></div> : <Empty>No ingredients linked.</Empty>;
          })()}
        </section>
        <section style={{ marginTop: 24 }}>
          <h2>🍴 Last eatings</h2>
          {meals.length ? <div className="card lines">{meals.map((m: any) => <div className="line" key={m.id}>
            {m.photo ? <AttImg att={m.photo} alt="" className="line-pic" /> : null}
            <div className="line-body"><span className="line-t">{m.meal || 'Meal'}{m.time ? ` · ${m.time}` : ''}</span><span className="line-m">{fmtDate(m.date)}</span></div>
            {+m.cal ? <span className="mu">🔥 {m.cal} kcal</span> : null}
          </div>)}</div> : <Empty>No food-log entries for this dish yet.</Empty>}
        </section>
        <section style={{ marginTop: 24 }}>
          <h2>💰 Spent</h2>
          <p className="mu">Finance expenses linked to this dish by its dish link or name. Ingredient estimate is shown above from linked Budget prices.</p>
          {spending.length ? <div className="tw"><table><thead><tr><th>Date</th><th>Expense</th><th>Paid to</th><th style={{ textAlign: 'right' }}>Amount</th></tr></thead><tbody>{spending.map((e: any) => <tr key={e.id}><td>{fmtDate(e.date)}</td><td>{e.desc || '—'}{e.cat ? <small className="mu" style={{ display: 'block' }}>{e.cat}</small> : null}</td><td>{e.merch || '—'}</td><td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{money(+e.amt || 0)}</td></tr>)}</tbody><tfoot><tr><th colSpan={3}>Total</th><th style={{ textAlign: 'right' }}>{money(spent)}</th></tr></tfoot></table></div> : <Empty>No Finance expenses are linked to this dish yet.</Empty>}
        </section>
      </FullView> : null}
    </>
  );
}

/** 💰 What a dish or meal costs, from its ingredients' amounts and budget prices; ~ when some ingredients can't be counted yet. */
const costCol = (of: (r: any) => { cost: number; missing: string[] }) => ({
  l: 'Cost', ic: '💰',
  cell: (r: any) => { const c = of(r); if (!c.cost && !c.missing.length) return null; return <span title={c.missing.length ? `Not counted yet (add how much, and the price and purchase/base unit in Budget): ${c.missing.join(', ')}` : undefined}>{c.missing.length ? '~ ' : ''}{moneyFine(c.cost, 2)}</span>; },
});

/** 🗓️ What to eat through the week: one box per day and meal, saved as you leave it. */
/** The day name of tomorrow (Mon…Sun). */
const tomorrowName = () => DAYS[new Date().getDay()];
/** Tomorrow's date (YYYY-MM-DD). */
const tomorrow = () => { const d = new Date(); d.setDate(d.getDate() + 1); return ld(d); };

/** 🌅 Diet › Tomorrow: what the meal plan says for tomorrow, the same as Today's diet. */
function DietTomorrow() {
  return <TodaysDiet dayName={tomorrowName()} />;
}

/** 🍽️ Today's (or tomorrow's) diet: what the meal plan says for that day, meal by meal, with each dish's photo (Diet › Today). */
export function TodaysDiet({ dayName = todayName() }: { dayName?: string } = {}) {
  const { S, list, add, del, readOnly } = useStore();
  const isToday = dayName === todayName();
  const eatToday = (S.mealPlan || {})[dayName] || {};
  const dishPic = (n: string) => list('dish').find((x: any) => same(x.name, n))?.photo;
  const day = isToday ? today() : tomorrow();
  const logged = (meal: string, name: string) => list('meal').filter((m: any) => m.date === day && m.meal === meal && foodsOf(m).some((food) => same(food, name)));
  const complete = (slot: string, meal: string, name: string, checked: boolean) => {
    if (readOnly) return;
    const matches = logged(meal, name);
    if (!checked) {
      matches.filter((m: any) => m.planSlot === slot && same(m.planDish, name)).forEach((m: any) => del('meal', m.id));
      return;
    }
    if (matches.length) return;
    const now = new Date(), dish = list('dish').find((d: any) => same(d.name, name));
    const macros = dish ? dishMacros(dish, list('bud')) : null;
    add('meal', {
      id: now.getTime(), date: day, meal, time: now.toTimeString().slice(0, 5), food: [name],
      planSlot: slot, planDish: name, created: now.toISOString(),
      ...Object.fromEntries(DISH_FIGS.map((key) => [key, +dish?.[key] || (macros as any)?.[key] || 0])),
    });
  };
  // 🍽️ only the meals planned today, each a card of its dishes to tick; how much of the day's plan is eaten, at the top
  const MEAL_IC: Record<string, string> = { early: '🌅', pre: '🏋️', post: '💪', breakfast: '🍳', lunch: '🍛', mid: '☕', dinner: '🍽️', night: '🌙' };
  const planned = MEAL_SLOTS.filter(([k]) => planLines(eatToday[k]).length);
  // what's to eat: dishes joined by AND each count; ones joined by OR are choices, done when any one is eaten
  const units = (k: string, l: string) => {
    const names = planLines(eatToday[k]), joins = planJoins(eatToday[k]), out: boolean[] = [];
    names.forEach((n: string, i: number) => { const d = logged(l, n).length > 0; if (i && joins[i - 1] === 'OR') out[out.length - 1] = out[out.length - 1] || d; else out.push(d); });
    return out;
  };
  const all = planned.flatMap(([k, l]) => units(k, l));
  const eaten = all.filter(Boolean).length;
  const skipped = MEAL_SLOTS.filter(([k]) => !planLines(eatToday[k]).length).map(([, l]) => l);
  const dayLabel = isToday ? 'Today' : 'Tomorrow';
  return (
    <Card title={`${isToday ? '🍽️' : '🌅'} ${dayLabel}’s diet · ${DAY_NAMES[dayName]}`}>
      {planned.length ? (
        <>
          <div className="td-prog" role="status" aria-label={`${eaten} of ${all.length} eaten`}>
            <span className="td-prog-bar"><i style={{ width: `${all.length ? Math.round((eaten / all.length) * 100) : 0}%` }} /></span>
            <b>{eaten} of {all.length}</b> <span className="mu">eaten{eaten === all.length && all.length ? ' 🎉' : ''}</span>
          </div>
          <div className="today-diet">
            {planned.map(([k, l]) => {
              const names = planLines(eatToday[k]), joins = planJoins(eatToday[k]);
              const allHere = units(k, l).every(Boolean);
              return (
                <section key={k} className={'td-meal' + (allHere ? ' all' : '')}>
                  <h4 className="td-meal-h"><span aria-hidden="true">{MEAL_IC[k] || '🍽️'}</span> <span className="td-meal-n">{l}</span>{allHere ? <span className="td-ok" title="All eaten">✓</span> : null}</h4>
                  {names.map((n: string, i: number) => {
                    const matches = logged(l, n), done = matches.length > 0;
                    const manual = matches.some((m: any) => m.planSlot !== k || !same(m.planDish, n));
                    return (
                      <Fragment key={`${n}-${i}`}>
                        {i ? <div className="td-join">{(joins[i - 1] || 'AND').toLowerCase()}</div> : null}
                        <label className={'td-dish' + (done ? ' done' : '')} title={manual ? 'Already recorded in Food logger' : done ? 'Eaten: untick to undo' : 'Tick when eaten'}>
                          <input type="checkbox" className="done-ck" aria-label={`Completed ${n} for ${l}`} checked={done} disabled={readOnly || manual} onChange={(e) => complete(k, l, n, e.target.checked)} />
                          {dishPic(n) ? <AttImg att={dishPic(n)} alt="" className="td-pic" /> : <span className="td-pic none" aria-hidden="true">🍲</span>}
                          <span className="td-name">{n}</span>
                        </label>
                      </Fragment>
                    );
                  })}
                </section>
              );
            })}
          </div>
          {skipped.length ? <p className="mu td-skip">Not planned {isToday ? 'today' : 'tomorrow'}: {skipped.join(', ')}</p> : null}
        </>
      ) : <p className="mu" style={{ margin: 0 }}>Nothing planned for {isToday ? 'today' : 'tomorrow'} yet. Add it in the Meal planner’s {DAY_NAMES[dayName]} row.</p>}
    </Card>
  );
}

const plannerMacroFigure = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });

export function MealPlanner() {
  const { S, setKey } = useStore();
  const { list } = useStore();
  const [showInfo, setShowInfo] = useState(true);
  const [cellClipboard, setCellClipboard] = useState<string | null>(null);
  const [dragSource, setDragSource] = useState<{ day: string; slot: string; index: number } | null>(null);
  // ☰ Table or ▦ Cards (one card per day), remembered in this browser
  const [view, setViewState] = useState<'table' | 'cards'>('table');
  useEffect(() => { try { if (localStorage.getItem('lifemgr-mealplan-view') === 'cards') setViewState('cards'); } catch {} }, []);
  const setView = (v: 'table' | 'cards') => { setViewState(v); try { localStorage.setItem('lifemgr-mealplan-view', v); } catch {} };
  const plan = S.mealPlan || {};
  const set = (day: string, slot: string, v: string) => {
    if ((plan[day]?.[slot] || '') !== v) setKey('mealPlan', { ...plan, [day]: { ...plan[day], [slot]: v } });
  };
  const dishes = list('dish').filter((d: any) => String(d.name || '').trim()).sort((a: any, b: any) => String(a.name).localeCompare(String(b.name)));
  const budgetItems = list('bud');
  const dishFor = (n: string) => dishes.find((x: any) => same(x.name, n));
  // 🍽️ one meal slot: its dish cards, macros, copy-from button and add picker (the same in Table and Cards)
  const slotEditor = (d: string, k: string, l: string) => {
    const current = plan[d]?.[k] || '', planned = planLines(current), joins = planJoins(current);
    const profile = showInfo && planned.length ? planSlotMacros(planned.map(dishFor), joins, budgetItems) : [];
    const other = k === 'dinner' ? 'lunch' : k === 'lunch' ? 'dinner' : '';
    const from = other ? String(plan[d]?.[other] || '').trim() : '';
    return (
      <>
        <div className="mp-picked" aria-label={`${DAY_NAMES[d]} ${l} planned dishes`}>
          {planned.map((n: string, i: number) => {
            const dish = dishFor(n);
            return <Fragment key={`${n}-${i}`}>
              {i ? <select className="mp-join" aria-label={`Join ${DAY_NAMES[d]} ${l} dishes with`} value={joins[i - 1] || 'AND'} onChange={(e) => { const next = [...joins]; next[i - 1] = e.target.value as 'AND' | 'OR'; set(d, k, planText(planned, next)); }}><option value="AND">AND</option><option value="OR">OR</option></select> : null}
              <span className={'mp-picked-dish' + (dragSource?.day === d && dragSource?.slot === k && dragSource?.index === i ? ' dragging' : '')} draggable onDragStart={(e) => {
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', `${d}\t${k}\t${i}`);
                setDragSource({ day: d, slot: k, index: i });
              }} onDragOver={(e) => {
                if (dragSource?.day === d && dragSource?.slot === k) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }
              }} onDrop={(e) => {
                e.preventDefault();
                if (dragSource?.day === d && dragSource?.slot === k && dragSource.index !== i) {
                  const reordered = [...planned];
                  const [moved] = reordered.splice(dragSource.index, 1);
                  reordered.splice(i, 0, moved);
                  set(d, k, planText(reordered, joins));
                }
                setDragSource(null);
              }} onDragEnd={() => setDragSource(null)} title="Drag to reorder">
                {dish?.photo ? <AttImg att={dish.photo} alt={dish.name} className="mp-picked-photo" /> : <span className="mp-picked-photo mp-no-photo" aria-hidden="true">🍲</span>}
                <span className="mp-picked-name">{dish?.name || n}</span>
                <button type="button" aria-label={`Remove ${dish?.name || n} from ${DAY_NAMES[d]} ${l}`} onClick={() => {
                  const nextDishes = planned.filter((_, index) => index !== i);
                  const nextJoins = i === 0 ? joins.slice(1) : i === planned.length - 1 ? joins.slice(0, -1) : [...joins.slice(0, i - 1), joins[i - 1] || 'AND', ...joins.slice(i + 1)];
                  set(d, k, planText(nextDishes, nextJoins));
                }}>×</button>
              </span>
            </Fragment>;
          })}
        </div>
        {profile.length > 0 && <dl className="mp-slot-macros" aria-label={`${DAY_NAMES[d]} ${l} macros`}>
          {profile.map(({ key, label, unit, min, max }) => <div key={key}>
            <dt>{label}</dt>
            <dd>{min == null || max == null ? '—' : `${plannerMacroFigure.format(min)}${min === max ? '' : `–${plannerMacroFigure.format(max)}`} ${unit}`}</dd>
          </div>)}
        </dl>}
        {/* ⧉ lunch and dinner: copy one from the other, that day */}
        {from && from !== current.trim() ? <button type="button" className="fclear mp-same" title={`Plan the same dishes as ${DAY_NAMES[d]}’s ${other}`} onClick={() => set(d, k, from)}>⧉ Same as {other}</button> : null}
        {/* 🔎 each pick adds one saved dish; repeat to choose several */}
        {dishes.length ? <SearchPick className="mp-add" value="" none="＋ Dish" label={`Add a dish to ${DAY_NAMES[d]} ${l}`}
          opts={dishes.filter((x: any) => !planned.some((n: string) => same(n, x.name))).map((x: any) => ({ v: String(x.name), l: String(x.name), img: x.photo, hint: x.cuisine || x.dkind }))}
          onPick={(n) => { if (n) set(d, k, planText([...planned, n], planned.length ? [...joins, 'AND'] : [])); }} /> : null}
      </>
    );
  };
  return (
    <>
    <div className="lbar" style={{ gap: 8, margin: '0 0 10px', flexWrap: 'wrap' }}>
      <button type="button" className="fclear" aria-label="Meal Planner macro info" aria-pressed={showInfo} onClick={() => setShowInfo((visible) => !visible)}>
        Info {showInfo ? 'on' : 'off'}
      </button>
      <div className="vtog" role="group" aria-label="Meal planner view">
        {([['table', '☰', 'Table'], ['cards', '▦', 'Cards']] as const).map(([v, i, l]) => <button key={v} type="button" className={view === v ? 'on' : ''} aria-pressed={view === v} onClick={() => setView(v)}>{i} {l}</button>)}
      </div>
    </div>
    {view === 'cards' ? (
      <div className="mp-cards">
        {Object.keys(DAY_NAMES).map((d) => (
          <section key={d} className={'mp-card' + (d === todayName() ? ' on' : '')} aria-label={`${DAY_NAMES[d]} meal plan`}>
            <h3 className="mp-card-h">{DAY_NAMES[d]}{d === todayName() ? <span className="tag" style={{ marginLeft: 8 }}>Today</span> : null}</h3>
            {MEAL_SLOTS.map(([k, l]) => (
              <div key={k} className={'mp-cslot' + (planLines(plan[d]?.[k] || '').length ? ' has' : '')}>
                <div className="mp-cslot-h">{l}</div>
                {slotEditor(d, k, l)}
              </div>
            ))}
          </section>
        ))}
      </div>
    ) : (
    <div className="tw mealplan">
      <table>
        <thead><tr><th aria-label="Day" />{MEAL_SLOTS.map(([k, l]) => <th key={k}>{l}</th>)}</tr></thead>
        <tbody>
          {Object.keys(DAY_NAMES).map((d) => (
            <tr key={d} className={d === todayName() ? 'on' : ''}>
              <th scope="row">{d}</th>
              {MEAL_SLOTS.map(([k, l]) => (
                <td key={k} tabIndex={0} onClick={(e) => { if (!(e.target instanceof HTMLElement && e.target.closest('button,input,select'))) e.currentTarget.focus(); }} onKeyDown={(e) => {
                  const mod = e.ctrlKey || e.metaKey;
                  if (!mod || e.altKey) return;
                  const target = e.target;
                  if (target instanceof HTMLInputElement && target.selectionStart !== target.selectionEnd) return;
                  if (e.key.toLowerCase() === 'c') {
                    e.preventDefault();
                    const value = plan[d]?.[k] || '';
                    setCellClipboard(value);
                    navigator.clipboard?.writeText(value).catch(() => {});
                  } else if ((e.key.toLowerCase() === 'b' || e.key.toLowerCase() === 'v') && cellClipboard !== null) {
                    e.preventDefault();
                    set(d, k, cellClipboard.trim());
                  }
                }}>
                  {slotEditor(d, k, l)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    )}
    </>
  );
}

/** 💧 How much water you drank today, against your daily goal. */
function useWaterToday() {
  const { S, list } = useStore();
  const t = today();
  const drank = sumOf(list('water'), 'ml', (r) => r.date === t);
  const goal = +S.waterGoal || WATER_GOAL;
  return { drank, goal, left: Math.max(0, goal - drank), pct: Math.min(100, (drank / goal) * 100) };
}

/** 💧 A glass that fills to how much of today's target you've drunk, with a gentle wave on top. */
function WaterGlass({ pct, size = 150, label }: { pct: number; size?: number; label?: React.ReactNode }) {
  const p = Math.max(0, Math.min(100, pct));
  // the glass: wider at the top; the water rises from the bottom (y 112) to the rim (y 12)
  const top = 112 - p;
  return (
    <div className="wglass" style={{ width: size, height: size * 1.25 }} role="img" aria-label={`${Math.round(p)}% of today's water target`}>
      <svg viewBox="0 0 100 125" width="100%" height="100%">
        <defs>
          <clipPath id={`wg-${size}`}><path d="M14 10 L86 10 L76 114 Q75 118 71 118 L29 118 Q25 118 24 114 Z" /></clipPath>
          <linearGradient id={`wgf-${size}`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#6cc4f5" /><stop offset="1" stopColor="#1f7fd1" /></linearGradient>
        </defs>
        <g clipPath={`url(#wg-${size})`}>
          <rect x="0" y="0" width="100" height="125" className="wglass-air" />
          {p > 0 ? <g className="wglass-water" style={{ transform: `translateY(${top}px)` }}>
            <path className="wglass-wave" d="M-100 6 Q-87.5 0 -75 6 T-50 6 T-25 6 T0 6 T25 6 T50 6 T75 6 T100 6 T125 6 T150 6 T175 6 T200 6 V140 H-100 Z" fill={`url(#wgf-${size})`} />
          </g> : null}
          {/* bubbles */}
          {p > 8 ? [[34, 0.2], [58, 1.1], [46, 2]].map(([x, d]) => <circle key={x} className="wglass-bubble" cx={x} cy={112} r="1.8" style={{ animationDelay: `${d}s` }} />) : null}
        </g>
        <path d="M14 10 L86 10 L76 114 Q75 118 71 118 L29 118 Q25 118 24 114 Z" className="wglass-edge" />
        {/* the shine down the side of the glass */}
        <path d="M22 18 L30 104" className="wglass-shine" />
      </svg>
      {label ? <div className="wglass-label">{label}</div> : null}
    </div>
  );
}

/** A row of small glasses, one for each 250 ml of the target, filled as you drink. */
function GlassRow({ drank, goal }: { drank: number; goal: number }) {
  const n = Math.max(1, Math.min(24, Math.round(goal / 250)));
  return (
    <div className="wrow" aria-label={`${Math.min(n, Math.floor(drank / 250))} of ${n} glasses`}>
      {Array.from({ length: n }, (_, i) => {
        const fill = Math.max(0, Math.min(1, (drank - i * 250) / 250));
        return (
          <svg key={i} viewBox="0 0 20 26" width="20" height="26" className="wrow-g">
            <clipPath id={`wr-${i}`}><path d="M2 2 H18 L16 24 H4 Z" /></clipPath>
            <rect x="0" y={2 + 22 * (1 - fill)} width="20" height="24" clipPath={`url(#wr-${i})`} fill="#3a9be6" />
            <path d="M2 2 H18 L16 24 H4 Z" fill="none" className="wglass-edge" strokeWidth="1.4" />
          </svg>
        );
      })}
    </div>
  );
}

/** Diet › 💧 Water: one tap for a glass, half a litre or a litre (or any amount), today's total against your goal, and every drink logged. */
export function WaterLogger() {
  const { S, add, setKey } = useStore();
  const w = useWaterToday();
  const [amount, setAmount] = useState('');
  const [goalEdit, setGoalEdit] = useState(false);
  const log = (ml: number) => {
    if (!(ml > 0)) return;
    const n = new Date();
    add('water', { id: Date.now(), created: n.toISOString(), date: today(), time: `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`, ml: Math.round(ml) });
  };
  const done = w.drank >= w.goal;
  return (
    <>
      <Card title={<>💧 Today · {fmtWater(w.drank)} / {fmtWater(w.goal)}{done ? <span className="tag" style={{ marginLeft: 8 }}>🎉 Goal reached</span> : null}</>}>
        <div className="wtop">
          <WaterGlass pct={w.pct} label={<><b>{fmtWater(w.drank)}</b><small>of {fmtWater(w.goal)} · {Math.round(w.pct)}%</small></>} />
          <div style={{ flex: 1, minWidth: 200 }}>
            <GlassRow drank={w.drank} goal={w.goal} />
        <p className="mu" style={{ margin: '6px 0 10px' }}>{done ? 'You’re hydrated for today — keep sipping through the day.' : `${fmtWater(w.left)} to go, about ${Math.ceil(w.left / 250)} glass${Math.ceil(w.left / 250) === 1 ? '' : 'es'}.`}</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <button type="button" className="btn" onClick={() => log(250)}>🥛 + Glass (250 ml)</button>
          <button type="button" className="btn" onClick={() => log(500)}>🍶 + 500 ml</button>
          <button type="button" className="btn" onClick={() => log(1000)}>🧴 + 1 L</button>
          <form style={{ display: 'flex', gap: 6, alignItems: 'center' }} onSubmit={(e) => { e.preventDefault(); log(+amount); setAmount(''); }}>
            <input type="number" min="1" inputMode="numeric" placeholder="ml" aria-label="How much, in ml" value={amount} onChange={(e) => setAmount(e.target.value)} style={{ width: 90 }} />
            <button type="submit" className="fclear" disabled={!(+amount > 0)}>＋ Add</button>
          </form>
        </div>
          </div>
        </div>
        <p className="mu" style={{ margin: '10px 0 0', fontSize: 13 }}>
          🎯 Daily goal: {goalEdit ? (
            <form style={{ display: 'inline-flex', gap: 6 }} onSubmit={(e) => { e.preventDefault(); const v = +(new FormData(e.currentTarget).get('g') as string); setKey('waterGoal', v > 0 ? Math.round(v) : WATER_GOAL); setGoalEdit(false); }}>
              <input name="g" type="number" min="250" step="250" defaultValue={+S.waterGoal || WATER_GOAL} style={{ width: 90 }} aria-label="Daily goal in ml" autoFocus /> ml
              <button type="submit" className="fclear">Save</button>
            </form>
          ) : <>{fmtWater(w.goal)} <button type="button" className="fclear" onClick={() => setGoalEdit(true)}>✏️ Change</button></>}
          {' '}· also set in 🥗 Diet type · Quick capture works too: “water 500ml”, “drank 2 glasses”.
        </p>
      </Card>
      <Crud k="water" empty="Nothing logged yet — tap a glass above." editable confirmDelete="drink" defaults={{ date: today() }} />
    </>
  );
}

function DietToday() {
  const { S, list } = useStore();
  const weight = latestBodyWeight(list('wt'));
  const goal = +S.calGoal || 2000;
  const t = today();
  const kcal = sumOf(list('meal'), 'cal', (r) => r.date === t);
  const eaten = (n: string) => sumOf(list('meal'), n, (r) => r.date === t);
  const macros = S.macros || {};
  return (
    <>
      <Card title={<>🍽️ Today · {kcal} / {goal} kcal{S.dtype ? <span className="tag" style={{ marginLeft: 8 }}>🥗 {S.dtype}</span> : null}{[].concat(S.allergens || []).length ? <span className="tag" style={{ marginLeft: 8 }}>⚠️ Allergic to {[].concat(S.allergens).join(', ')}</span> : null}</>}>
        <Bar pct={(kcal / goal) * 100} cls={kcal > goal ? 'o' : ''} />
        <WaterLine />
        <div className="macros">
          {MACROS.map(([n, l, i, g]) => {
            const v = eaten(n), goalG = g === 'mPro' ? dailyProtein(Number(macros.proteinPerKg), weight, Number(macros.mPro)) : +macros[g] || 0;
            return (
              <div key={n} className="macro">
                <div className="row"><span>{i} {l}</span><span className="mu">{Math.round(v * 10) / 10}{goalG ? ` / ${goalG}` : ''} g</span></div>
                {goalG ? <Bar pct={(v / goalG) * 100} cls={v > goalG * 1.1 ? 'o' : ''} /> : <small className="mu">No goal set</small>}
              </div>
            );
          })}
        </div>
      </Card>
      <TodaysDiet />
    </>
  );
}

/** 💧 on Diet › Today: water drunk against the goal, with a glass to add in one tap. */
function WaterLine() {
  const { add } = useStore();
  const w = useWaterToday();
  const glass = () => { const n = new Date(); add('water', { id: Date.now(), created: n.toISOString(), date: today(), time: `${String(n.getHours()).padStart(2, '0')}:${String(n.getMinutes()).padStart(2, '0')}`, ml: 250 }); };
  return (
    <div className="macro wline" style={{ margin: '10px 0' }}>
      <WaterGlass pct={w.pct} size={44} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="row"><span>💧 Water</span><span className="mu">{fmtWater(w.drank)} / {fmtWater(w.goal)} <button type="button" className="fclear" onClick={glass}>🥛 + Glass</button></span></div>
        <GlassRow drank={w.drank} goal={w.goal} />
      </div>
    </div>
  );
}

const DAY_NAMES: Record<string, string> = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' };
/** "4 sets × 5 reps · 60 s rest · 20 min" for one exercise of the plan. */
/** The budget items an exercise is done with, by name ("Dumbbells, Bench"). */
const equipNames = (r: any, list?: (k: string) => any[]) => (list ? ([] as any[]).concat(r?.equip || []).map((k) => list('bud').find((b: any) => `bud:${b.id}` === String(k).split('@')[0])?.name).filter(Boolean).join(', ') : '');
/** "4 sets × 5 reps · 60 s rest · 🏋️ Dumbbells" for one exercise (with `list`, the equipment by name). */
const exDetail = (r: any, list?: (k: string) => any[]) => [
  +r.sets && +r.reps ? `${+r.sets} sets × ${+r.reps} reps` : +r.sets ? `${+r.sets} sets` : +r.reps ? `${+r.reps} reps` : '',
  r.phase ? `🏷️ ${r.phase}` : '', +r.rest ? `${+r.rest} s rest` : '', +r.dur ? fmtMins(r.dur) : '', r.etype === 'Yoga' ? '🧘 Yoga' : r.etype === 'Other' ? '✳️ Other' : r.via === 'Bodyweight' ? '🤸 Bodyweight' : r.via === 'Equipment' ? `🏋️ ${equipNames(r, list) || 'Equipment'}` : '',
].filter(Boolean).join(' · ');

const WP_DAYS = 'wpDays'; // { Mon: ['Chest', 'Triceps'], … }: each day's muscle targets

function workoutTargets(day: string, saved: Record<string, string[]>, rows: { day: string; mus?: string }[]): string[] {
  if (Array.isArray(saved[day])) return saved[day];
  return [...new Set(rows.filter(row => row.day === day).map(row => String(row.mus || '').trim()).filter(Boolean))];
}

function WorkoutDayMuscles({ names }: { names: string[] }) {
  if (!names.length) return null;
  return <span className="day-divider-muscles">💪 {names.join(', ')}</span>;
}

/** 💪 Muscle plan tab: each day's muscle targets, editable here (add / remove a muscle). */
function MusclePlan() {
  const { S, list, setKey, readOnly } = useStore();
  const all = list('wp');
  const [adding, setAdding] = useState<string | null>(null);
  const saved = S[WP_DAYS] || {};
  const targetsOf = (d: string) => workoutTargets(d, saved, all);
  const setTargets = (d: string, t: string[]) => setKey(WP_DAYS, { ...Object.fromEntries(weekDays().map((x) => [x, targetsOf(x)])), [d]: t });
  return (
    <Card title="💪 Muscle plan">
      <datalist id="wp-muscles">{MUSCLES.map((m) => <option key={m} value={m} />)}</datalist>
      <ul className="ov-list">
        {weekDays().map((d) => {
          const targets = targetsOf(d);
          const addTarget = (v: string) => { v = v.trim(); if (v && !targets.some((t) => same(t, v))) setTargets(d, [...targets, v]); setAdding(null); };
          return (
            <li key={d} className="ov-row">
              <span className="ov-sched-t">
                <b>{DAY_NAMES[d]}</b> :- {targets.length ? targets.map((t) => (
                  <span key={t} className="tag withpic"><MusIcon name={t} />{t}{readOnly ? null : <button type="button" aria-label={`Remove ${t} from ${DAY_NAMES[d]}`} onClick={() => setTargets(d, targets.filter((x) => x !== t))}>×</button>}</span>
                )) : 'Rest'}
              </span>
              {!readOnly && (adding === d ? (
                <input autoFocus list="wp-muscles" placeholder="Muscle, e.g. Chest" style={{ width: 170 }}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTarget(e.currentTarget.value); } else if (e.key === 'Escape') setAdding(null); }}
                  onBlur={(e) => addTarget(e.currentTarget.value)} />
              ) : <button type="button" className="fclear" onClick={() => setAdding(d)}>＋ Add target</button>)}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
const same = (a: any, b: any) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

function workoutPhoto(row: any, list: (key: string) => any[]) {
  return row.photo || [...list('exer'), ...list('yoga')].find(exercise => same(exercise.name, row.ex))?.photo;
}
const MUS_PHOTOS = 'musPhotos'; // muscle photos from before the Muscles tab: moved into the muscles list when it opens

/** A muscle's own photo (Physical › Muscles) as a small round icon, or 💪 when it has none. */
function MusIcon({ name }: { name: string }) {
  const { list } = useStore();
  const p = list('muscle').find((m: any) => same(m.name, name))?.photo;
  return p ? <AttImg att={p} alt="" className="logo mus-ic" /> : <>💪 </>;
}
function MusclePhoto({ name }: { name: string }) {
  const { list } = useStore();
  const row = list('muscle').find((m: any) => same(m.name, name)), cur = row?.photo;
  return cur ? <AttImg att={cur} alt={name} className="wplan-thumb" /> : null;
}

/** Physical › Muscles: each muscle's name, photo and notes, with every exercise in the plan that works it. */
function Muscles() {
  const { S, list, add, patch, setKey } = useStore();
  const rows = list('wp');
  // muscles named in the plan (day targets, exercises) are added to the list, with photos set on the week card before
  useEffect(() => {
    const have = list('muscle'), photos = S[MUS_PHOTOS] || {};
    const named = [...Object.values(S[WP_DAYS] || {}).flat(), ...rows.map((r: any) => r.mus)].map((x: any) => String(x || '').trim()).filter(Boolean);
    const missing = [...new Map(named.map((n) => [n.toLowerCase(), n])).values()].filter((n) => !have.some((m: any) => same(m.name, n)));
    let id = Date.now();
    missing.forEach((name) => add('muscle', { id: id++, name, ...(photos[name.toLowerCase()] ? { photo: photos[name.toLowerCase()] } : {}), created: new Date().toISOString() }));
    have.forEach((m: any) => { const p = photos[String(m.name).trim().toLowerCase()]; if (p && !m.photo) patch('muscle', m.id, { photo: p }); });
    if (Object.keys(photos).length) setKey(MUS_PHOTOS, {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const order = weekDays();
  const exOf = (m: any) => { const fam = muscleFamily(list('muscle'), m.name); return rows.filter((r: any) => fam.has(String(r.mus ?? '').trim().toLowerCase())); };
  const exSorted = (m: any) => exOf(m).sort((a: any, b: any) => order.indexOf(a.day) - order.indexOf(b.day));
  // renaming a muscle renames it in the plan too (its exercises and the days that target it)
  const renamed = (before: any, after: any) => {
    if (same(before.name, after.name)) return;
    rows.forEach((r: any) => { if (same(r.mus, before.name)) patch('wp', r.id, { mus: after.name }); });
    const days = S[WP_DAYS] || {};
    setKey(WP_DAYS, Object.fromEntries(Object.entries(days).map(([d, t]: [string, any]) => [d, (t || []).map((x: string) => (same(x, before.name) ? after.name : x))])));
  };
  return (
    <Crud
      k="muscle" empty="No muscles yet. Add one, or give a day in your plan a muscle target." editable photoInTitle confirmDelete="muscle" parentField="parent" childLabel="sub-muscle"
      onEdited={renamed}
      extra={[{ l: 'Exercises', ic: '🏋️', cell: (m) => { const ex = exSorted(m); return ex.length ? (
        <ul className="mus-ex">{ex.map((r: any) => <li key={r.id}><span className="tag">{r.day}</span> <b>{r.ex}</b>{exDetail(r, list) ? <span className="mu"> ({exDetail(r, list)})</span> : null}</li>)}</ul>
      ) : <span className="mu">None in your plan yet</span>; } }]}
    />
  );
}

/** Exercises in the plan join the Exercises list, so they can be picked anywhere from the start. */
function useExercisesFromPlan() {
  const { list, add } = useStore();
  const rows = list('wp');
  useEffect(() => {
    let id = Date.now();
    // yoga poses stay in Yoga; anything else in the plan joins Physical exercises
    const have = new Set([...list('exer'), ...list('yoga')].map((x: any) => String(x.name).trim().toLowerCase()));
    rows.forEach((r: any) => {
      const n = String(r.ex || '').trim();
      if (!n || have.has(n.toLowerCase()) || r.etype === 'Yoga' || r.etype === 'Other') return;
      have.add(n.toLowerCase());
      add('exer', { id: id++, name: n, mus: r.mus || '', via: r.via || '', ...(r.photo ? { photo: r.photo } : {}), created: new Date().toISOString() });
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Workout › 🏋️ Exercises (5th tab): each exercise's name, photo, muscle and notes, with where it is in the plan. Those in the plan join by themselves. */
function Exercises() {
  const { list, patch } = useStore();
  const rows = list('wp');
  const order = [EVERY_DAY, ...weekDays(), COOL_DOWN];
  const inPlan = (x: any) => rows.filter((r: any) => same(r.ex, x.name)).sort((a: any, b: any) => order.indexOf(a.day) - order.indexOf(b.day));
  const renamed = (before: any, after: any) => { if (!same(before.name, after.name)) rows.forEach((r: any) => { if (same(r.ex, before.name)) patch('wp', r.id, { ex: after.name }); }); };
  return (
    <Crud
      k="exer" empty="No exercises yet. Add one, or put one in your plan." editable photoInTitle confirmDelete="exercise"
      // 🗒️ Details starts from the notes template
      defaults={{ notes: EXER_NOTES }}
      // the notes template left as it was isn't kept (an empty template isn't details)
      onAdded={(x) => { if (String(x.notes || '').trim() === EXER_NOTES.trim()) patch('exer', x.id, { notes: '' }); }}
      onEdited={(b, x) => { renamed(b, x); if (String(x.notes || '').trim() === EXER_NOTES.trim()) patch('exer', x.id, { notes: '' }); }}
      // ✓ green beside the name of an exercise that's in your workout plan
      titleSuffix={(x) => (inPlan(x).length ? <span className="inplan" title={`In your workout plan (${inPlan(x).map((r: any) => r.day).join(', ')})`} aria-label="In your workout plan">✓</span> : null)}
      extra={[{ l: 'In your plan', ic: '📅', cell: (x) => { const ex = inPlan(x); return ex.length ? (
        <ul className="mus-ex">{ex.map((r: any) => <li key={r.id}><span className="tag">{r.day}</span>{exDetail(r, list) ? <span className="mu"> {exDetail(r, list)}</span> : null}</li>)}</ul>
      ) : <span className="mu">Not in your plan yet</span>; } }]}
    />
  );
}

/** Physical › 🏋️ Exercises: the kinds of exercise you do, each its own list: 🧘 Yoga and 💪 Physical exercises. */
function AllExercises() {
  const { list } = useStore();
  // fixed tab names (a count in one would change it, and the open tab with it)
  void list;
  return <Tabbed label="🧘 Yoga" before={[['🗂️ All', <EveryExercise key="all" />]]} main={<Yoga />} more={[['💪 Physical exercises', <Exercises key="phys" />]]} />;
}

/** Exercises › 🗂️ All: yoga poses and physical exercises in one list, A–Z; a click opens one in its own edit pop-up. */
function EveryExercise() {
  const { list, patch } = useStore();
  // renamed here as on its own tab: the workout plan follows; a Details template left as it was isn't kept
  const exerEdited = (b: any, x: any) => {
    if (!same(b.name, x.name)) list('wp').forEach((r: any) => { if (same(r.ex, b.name)) patch('wp', r.id, { ex: x.name }); });
    if (String(x.notes || '').trim() === EXER_NOTES.trim()) patch('exer', x.id, { notes: '' });
  };
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<'' | 'yoga' | 'exer'>('');
  const yogaApi = useRef<any>(null), exerApi = useRef<any>(null);
  const inPlan = (x: any) => list('wp').filter((r: any) => same(r.ex, x.name)).map((r: any) => r.day);
  const all = [
    ...list('yoga').map((r: any) => ({ r, k: 'yoga' as const, what: r.focus || r.ptype || '' })),
    ...list('exer').map((r: any) => ({ r, k: 'exer' as const, what: r.mus || '' })),
  ].filter((x) => !x.r.arch && String(x.r.name || '').trim()).sort((a, b) => String(a.r.name).localeCompare(String(b.r.name)));
  const needle = q.trim().toLowerCase();
  const shown = all.filter((x) => (!kind || x.k === kind) && (!needle || `${x.r.name} ${x.r.sa || ''} ${x.what}`.toLowerCase().includes(needle)));
  const n = (k: string) => all.filter((x) => x.k === k).length;
  return (
    <>
      <div className="lbar">
        <input type="search" className="lsearch" placeholder="🔎 Search exercises…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search exercises" />
        <div style={{ flex: 1 }} />
        <div className="vtog" role="group" aria-label="Kind">
          {([['', `All (${all.length})`], ['yoga', `🧘 Yoga (${n('yoga')})`], ['exer', `💪 Physical (${n('exer')})`]] as const).map(([k, l]) => (
            <button key={k} type="button" className={kind === k ? 'on' : ''} aria-pressed={kind === k} onClick={() => setKind(k)}>{l}</button>
          ))}
        </div>
      </div>
      {/* their pop-ups, the lists' own */}
      <div className="crud-ghost"><Crud k="yoga" filter={() => false} empty="" editable noAdd confirmDelete="pose" controller={(api) => (yogaApi.current = api)} /></div>
      <div className="crud-ghost"><Crud k="exer" filter={() => false} empty="" editable noAdd confirmDelete="exercise" onEdited={exerEdited} controller={(api) => (exerApi.current = api)} /></div>
      {!all.length ? <Empty>No exercises yet. Add yoga poses on 🧘 Yoga and gym or bodyweight exercises on 💪 Physical exercises.</Empty>
      : !shown.length ? <Empty>Nothing matches.</Empty> : (
        <Card>
          <ul className="ov-list">
            {shown.map(({ r, k, what }) => (
              <li key={k + r.id} className="ov-row" onClick={() => (k === 'yoga' ? yogaApi : exerApi).current?.edit(r)}>
                {r.photo ? <AttImg att={r.photo} alt="" className="logo" /> : <span aria-hidden="true">{k === 'yoga' ? '🧘' : '🏋️'}</span>}
                <button type="button" className="ov-t ov-open" title="Open it">{r.name}</button>
                {r.sa ? <span className="mu">({r.sa})</span> : null}
                <span className="tag">{k === 'yoga' ? '🧘 Yoga' : '💪 Physical'}</span>
                {r.level ? <span className="tag">📶 {r.level}</span> : null}
                {what ? <small className="mu">{k === 'yoga' ? '🎯' : '💪'} {[].concat(what).join(', ')}</small> : null}
                {inPlan(r).length ? <span className="inplan" title={`In your workout plan (${inPlan(r).join(', ')})`} aria-label="In your workout plan">✓</span> : null}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}

/** Exercises › 🧘 Yoga: your poses and breathing practices — Sanskrit name, type, level, how long you hold it, what it works, benefits and when to avoid it. */
function Yoga() {
  const { list } = useStore();
  const days = (x: any) => list('wp').filter((r: any) => same(r.ex, x.name)).map((r: any) => r.day);
  return <Crud k="yoga" empty="No yoga poses yet. Add the ones you practise, e.g. Downward dog, Tree pose, Anulom Vilom." editable photoInTitle duplicable confirmDelete="pose"
    titleSuffix={(r) => <>{r.sa ? <span className="mu" style={{ fontWeight: 400 }}> ({r.sa})</span> : null}{days(r).length ? <span className="inplan" title={`In your workout plan (${days(r).join(', ')})`} aria-label="In your workout plan">✓</span> : null}</>} />;
}

/** Puts an exercise you've already got on a day, in one pick: for a muscle, its own and those of the muscles under it. */
function PickExercise({ day, mus, compact = false }: { day: string; mus?: string; compact?: boolean }) {
  const { list, add } = useStore();
  const [phase, setPhase] = useState(day === EVERY_DAY ? 'Warm-up' : day === COOL_DOWN ? 'Stretching' : 'Workout');
  const [choosing, setChoosing] = useState(false);
  const family = mus ? muscleFamily(list('muscle'), mus) : null;
  const onIt = list('wp').filter((r: any) => r.day === day);
  // physical exercises by their muscle, yoga poses by what they work / stretch
  const fits = (ms: string[]) => !family || !ms.length || ms.some((m) => family.has(m.toLowerCase()));
  const can = [
    ...list('exer').filter((x: any) => fits([String(x.mus || '').trim()].filter(Boolean))),
    ...list('yoga').filter((x: any) => fits([].concat(x.focus || []).map((m: any) => String(m).trim()).filter(Boolean))).map((x: any) => ({ ...x, yoga: true })),
  ].filter((x: any) => !onIt.some((r: any) => same(r.ex, x.name))).sort((a: any, b: any) => String(a.name).localeCompare(String(b.name)));
  const pick = (id: string) => {
    const x = can.find((y: any) => `${y.yoga ? 'y' : 'e'}${y.id}` === id);
    if (x) add('wp', { id: Date.now(), day, phase, ex: x.name, mus: x.mus || mus || '', etype: x.yoga ? 'Yoga' : 'Physical exercise', ...(x.yoga ? {} : { via: x.via || '', equip: [].concat(x.equip || []) }), created: new Date().toISOString() });
    setChoosing(false);
  };
  const opts = can.map((x: any) => ({ v: `${x.yoga ? 'y' : 'e'}${x.id}`, l: String(x.name), img: x.photo, hint: x.yoga ? '🧘 Yoga' : undefined }));
  if (compact) return (
    <span className="wplan-pick-inline">
      {choosing ? <>
        <SearchPick className="wplan-pick-compact" value="" none="Choose exercise…" label={`Add exercise to ${DAY_NAMES[day] || day}`} opts={opts} onPick={pick} />
        <button type="button" className="x" aria-label={`Close exercise picker for ${DAY_NAMES[day] || day}`} onClick={() => setChoosing(false)}>×</button>
      </> : <button type="button" className="x wplan-add-ex" title={can.length ? `Add exercise to ${DAY_NAMES[day] || day}` : 'Add an exercise in Exercises first'} aria-label={`Add exercise to ${DAY_NAMES[day] || day}`} disabled={!can.length} onClick={() => setChoosing(true)}>＋</button>}
    </span>
  );
  if (!can.length) return null;
  return (
    <>
      <select aria-label={`Workout type for ${day}`} value={phase} onChange={(e) => setPhase(e.target.value)}>
        {WORKOUT_PHASES.map((type) => <option key={type} value={type}>{type}</option>)}
      </select>
      <SearchPick className="wplan-pick" value="" none="Pick existing…" label={`Pick an exercise for ${day}${mus ? `, ${mus}` : ''}`} opts={opts} onPick={pick} />
    </>
  );
}

/**
 * The week as you'd write it down: each day with its muscle targets (set right here), and under each target the
 * exercises for it; ＋ adds one for that day and muscle.
 */
/** A date's choice of plan: '' (everything), 'Equipment' (the gym) or 'Bodyweight'. */
const WP_VIA = 'wpVia';
const viaOn = (S: any, date: string) => String(S[WP_VIA]?.byDate?.[date] ?? (S[WP_VIA]?.date === date ? S[WP_VIA].via : '') ?? '');
/** Which version of a day's workout: all of it, the gym one, or the bodyweight one. */
function PlanVia({ date, dayLabel }: { date: string; dayLabel: string }) {
  const { S, setKey } = useStore();
  const v = viaOn(S, date);
  const opt = (val: string, label: string) => <button type="button" className={v === val ? 'on' : ''} aria-pressed={v === val} onClick={() => {
    const saved = S[WP_VIA] || {};
    const choices = { ...(saved.byDate || {}), ...(saved.date ? { [saved.date]: String(saved.via || '') } : {}), [date]: val };
    setKey(WP_VIA, { byDate: Object.fromEntries(Object.entries(choices).sort(([a], [b]) => b.localeCompare(a)).slice(0, 14)) });
  }}>{label}</button>;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', margin: '0 0 10px' }}>
      <span className="mu">{dayLabel} I’m following:</span>
      <div className="vtog" role="group" aria-label="Which workout today">{opt('', '🗂️ All')}{opt('Equipment', '🏋️ Gym (equipment)')}{opt('Bodyweight', '🤸 Bodyweight')}</div>
    </div>
  );
}

/** `only`: just that day (☀️ Today), with the every-day warm-up and cool-down — to follow, so it has no ＋ Add exercise. */
function WeekPlan({ onAdd, onEdit, onDelete, onMove, only, date, via }: { onAdd: (day: string, mus: string) => void; onEdit: (r: any) => void; onDelete: (r: any) => void; onMove: (source: number, target: number) => void; only?: string; date?: string; via?: string }) {
  const { S, list, setKey, patch, del, add, readOnly } = useStore();
  const nav = useContext(NavCtx);
  // ☀️ Today can follow the gym (equipment) or the bodyweight version of the day; exercises with no Via are in both
  const rows = list('wp').filter((r: any) => !via || !r.via || r.via === via || r.etype === 'Yoga' || r.etype === 'Other');
  const td = todayName();
  const [q, setQ] = useState('');
  const saved = S[WP_DAYS] || {};
  // a day's targets: the ones set for it, else the muscles its exercises name (plans made before targets were per day)
  const targetsOf = (d: string) => workoutTargets(d, saved, rows);
  const needle = q.trim().toLowerCase();
  const matchRow = (r: any) => !needle || [r.ex, r.mus, r.phase, r.etype, r.notes].some((v) => String(v || '').toLowerCase().includes(needle));
  const setTargets = (d: string, t: string[]) => setKey(WP_DAYS, { ...Object.fromEntries(weekDays().map((x) => [x, targetsOf(x)])), [d]: t });
  const [adding, setAdding] = useState<string | null>(null);
  const drag = useGroupedRowDrag(onMove);
  // ☀️ Today: each exercise is ticked like a schedule activity (blank → ✓ done → ✕ missed → blank), kept per date so every day starts blank
  const day = date || ld(new Date());
  const tracking = !!only && day === ld(new Date());
  const markOf = (r: any): string => r.log?.[day] || '';
  const setMark = (r: any, v: string) => {
    const log = { ...(r.log || {}) };
    if (v) log[day] = v; else delete log[day];
    // the last 90 days are kept
    patch('wp', r.id, { log: Object.fromEntries(Object.entries(log).sort(([a], [b]) => b.localeCompare(a)).slice(0, 90)) });
  };
  const tick = { get: (r: any) => markOf(r) === 'd', set: (r: any, v: boolean) => setMark(r, v ? 'd' : ''), missed: (r: any) => markOf(r) === 'x', setMissed: (r: any, v: boolean) => setMark(r, v ? 'x' : '') };
  const exercises = (ex: any[]) => {
    const o = ex.slice().sort(compareWorkoutOrder);
    const ids = o.map((r) => r.id);
    const canReorder = !readOnly && o.length > 1;
    return (
      <ul>
        {o.flatMap((r: any, i: number) => { const pic = workoutPhoto(r, list); const prev = i > 0 ? o[i - 1] : null; const items: any[] = []; if (only && prev && String(prev.mus || '').trim().toLowerCase() !== String(r.mus || '').trim().toLowerCase()) items.push(<li key={'div-' + r.id} className="hdiv wplan-muscle-divider" role="separator"><span>{String(r.mus || '').trim() || 'Other'}</span></li>); items.push(
          <li key={r.id} className={'wplan-ex' + (pic ? ' withpic' : '') + (tracking ? ' ticks' + (markOf(r) === 'd' ? ' done' : markOf(r) === 'x' ? ' missed' : '') : '') + (canReorder ? drag.className(r.id) : '')} {...(canReorder ? drag.row(r.id, r.day) : {})}>
            {canReorder ? drag.handle(r.id, r.day, r.ex, ids) : null}
            {tracking ? <ThreeTick t={tick} r={r} name={r.ex} /> : null}
            {pic ? <AttImg att={pic} alt="" className="wplan-thumb" /> : null}
            <span className="wplan-ext">
              <b>{r.ex}</b>
              {r.mus ? <span className="mu"> · {r.mus}</span> : null}
              {exDetail(r, list) ? <span className="mu"> — {exDetail(r, list)}</span> : null}
              {r.notes ? <div className="mu" style={{ fontSize: 12, whiteSpace: 'pre-line' }}><LinkText text={r.notes} /></div> : null}
            </span>
            <span className="wplan-acts">
              {/* ▶ times this exercise, filed under your fitness area; a running timer is saved first */}
              {String(S[RUN_KEY]?.todoId || '') === `wp:${r.id}`
                ? <button type="button" className="x" title="Running: open the timer" onClick={() => nav('timer', 'x')}>⏺</button>
                : <button type="button" className="ttplay" title={`Start timer for “${r.ex}”`} aria-label={`Start timer for ${r.ex}`} onClick={() => startTimerFor(r.ex, fitnessCategory(prodCatNames(list(PROD_CATS_KEY))), `wp:${r.id}`, S[RUN_KEY], add, setKey)}>▶</button>}
              {only ? null : <>
              <button type="button" className="x" disabled={!canReorder || i === 0} title="Move up" aria-label={`Move ${r.ex} up`} onClick={() => onMove(r.id, o[i - 1].id)}>↑</button>
              <button type="button" className="x" disabled={!canReorder || i === o.length - 1} title="Move down" aria-label={`Move ${r.ex} down`} onClick={() => onMove(r.id, o[i + 1].id)}>↓</button>
              <button type="button" className="x" title={`Edit “${r.ex}”`} aria-label={`Edit ${r.ex}`} onClick={() => onEdit(r)}>✏️</button>
              <button type="button" className="x" title={`Delete “${r.ex}”`} aria-label={`Delete ${r.ex}`} onClick={() => onDelete(r)}>✕</button>
              </>}
            </span>
          </li>); return items; })}
      </ul>
    );
  };
  // a target takes in its sub-muscles (Leg: Calves, Hamstrings…)
  const inMuscle = (target: string, mus: any) => muscleFamily(list('muscle'), target).has(String(mus ?? '').trim().toLowerCase());
  // 🔁 done daily, like a warm-up: saved once, and shown once above the week
  const daily = rows.filter((r: any) => r.day === EVERY_DAY);
  const cooling = rows.filter((r: any) => r.day === COOL_DOWN);
  // a muscle with its own photo shows it in place of 💪
  const hasPic = (name: string) => !!list('muscle').find((m: any) => same(m.name, name))?.photo;
  const repeats = repeatedExercises(rows);
  const [merging, setMerging] = useState('');
  const makeDaily = (g: { name: string; rows: any[] }) => {
    const [keep, ...rest] = g.rows;
    patch('wp', keep.id, { day: EVERY_DAY, edited: new Date().toISOString() });
    rest.forEach((r: any) => del('wp', r.id));
    // its muscle stops being a target on days with nothing else for it
    const left = rows.filter((r: any) => !g.rows.includes(r));
    if (S[WP_DAYS]) setKey(WP_DAYS, Object.fromEntries(Object.entries(S[WP_DAYS]).map(([d, t]: [string, any]) => [d, (t || []).filter((m: string) => !same(m, keep.mus) || left.some((r: any) => r.day === d && same(r.mus, m)))])));
    setMerging('');
  };
  return (
          <Card title={only ? `${tracking ? '☀️ Today' : '🌅 Tomorrow'} · ${DAY_NAMES[only] || only}` : '📅 Week at a glance'}>
      {!only ? <div className="lbar"><input type="search" className="lsearch" placeholder="🔎 Search exercises…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search exercises" /></div> : null}
      <datalist id="wp-muscles">{MUSCLES.map((m) => <option key={m} value={m} />)}</datalist>
      {(only ? [] : repeats).map((g) => (
        <p key={g.name} className="wplan-repeat" role="status">
          🔁 <b>{g.name}</b> is on {g.days} days.{' '}
          {merging === g.name ? <>Keep one, with {g.rows[0].day}’s details, and delete the other {g.rows.length - 1}? <button type="button" className="fclear" onClick={() => makeDaily(g)}>Yes, make it every day</button> <button type="button" className="fclear" onClick={() => setMerging('')}>Cancel</button></>
            : <button type="button" className="fclear" onClick={() => setMerging(g.name)}>Make it every day</button>}
        </p>
      ))}
      <div className="wplan-day wplan-daily">
        <div className="wplan-h"><b>🔥 Warm-up (every day)</b>{only ? null : <><button type="button" className="fclear" onClick={() => onAdd(EVERY_DAY, '')}>＋ Add exercise</button><PickExercise day={EVERY_DAY} /></>}</div>
        {daily.length ? exercises(daily) : <p className="mu" style={{ margin: 0, fontSize: 13 }}>{only ? 'No warm-up planned.' : 'Add what you do to start each workout, once here.'}</p>}
      </div>
      <div className="wplan">
        {(only ? [only] : weekDays()).map((d) => {
          const ex = rows.filter((r: any) => r.day === d && matchRow(r));
          const targets = targetsOf(d);
          const shownTargets = needle ? targets.filter((t) => String(t).toLowerCase().includes(needle)) : targets;
          const addTarget = (v: string) => { v = v.trim(); if (v && !targets.some((t) => same(t, v))) setTargets(d, [...targets, v]); setAdding(null); };
          return (
            <div key={d} className={'wplan-day' + (d === td ? ' wp-today' : '')}>
              <div className="wplan-h">
                <b>{DAY_NAMES[d]}</b>
                {shownTargets.map((t) => (
                  <span key={t} className="tag withpic"><MusIcon name={t} />{t}{only ? null : <button type="button" aria-label={`Remove ${t} from ${DAY_NAMES[d]}`} onClick={() => setTargets(d, targets.filter((x) => x !== t))}>×</button>}</span>
                ))}
                {!shownTargets.length && !ex.length && !needle ? <span className="mu">Rest day</span> : null}
                {needle && !shownTargets.length && !ex.length ? <span className="mu">No matches</span> : null}
                {only ? null : adding === d ? (
                  <input autoFocus list="wp-muscles" placeholder="Muscle, e.g. Chest" style={{ width: 170 }}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTarget(e.currentTarget.value); } else if (e.key === 'Escape') setAdding(null); }}
                    onBlur={(e) => addTarget(e.currentTarget.value)} />
                ) : <button type="button" className="fclear" onClick={() => setAdding(d)}>＋ Add target</button>}
                {only ? null : <PickExercise day={d} compact />}
              </div>
              {!only ? targets.map((t) => (
                  <div key={t} className="wplan-mus">
                    <div className="wplan-mh">{hasPic(t) ? <span className="withpic"><MusclePhoto name={t} /><b>{t}</b></span> : <span>💪 <b>{t}</b></span>}<button type="button" className="fclear" onClick={() => onAdd(d, t)}>＋ Add {t} exercise</button><PickExercise day={d} mus={t} /></div>
                  </div>
              )) : null}
              {ex.length ? exercises(ex) : null}
            </div>
          );
        })}
      </div>
      <div className="wplan-day wplan-daily wplan-cool">
        <div className="wplan-h"><b>🧊 General cool-down (every day)</b>{only ? null : <><button type="button" className="fclear" onClick={() => onAdd(COOL_DOWN, '')}>＋ Add exercise</button><PickExercise day={COOL_DOWN} /></>}</div>
        {cooling.length ? exercises(cooling) : <p className="mu" style={{ margin: 0, fontSize: 13 }}>{only ? 'No cool-down planned.' : 'Add what you do to finish each workout, once here.'}</p>}
      </div>
    </Card>
  );
}

/** 🔥 Sets planned per muscle and day, darker for more, so a muscle left out of the week stands out. */
function MuscleHeatmap() {
  const { list } = useStore();
  const days = weekDays();
  const rows = muscleHeat(list('wp'), list('muscle'), days);
  if (!rows.length) return <Empty>Add exercises with a muscle to your workout plan to see your balance.</Empty>;
  const top = Math.max(1, ...rows.flatMap((r) => Object.values(r.byDay)));
  const idle = rows.filter((r) => !r.total).map((r) => r.name), most = rows[0];
  const least = [...rows].reverse().find((r) => r.total);
  return (
    <>
      <Stats>
        <Stat l="💪 Most sets a week" v={most.total ? most.name : '—'} s={most.total ? `${most.total} sets` : undefined} />
        <Stat l="🪶 Fewest sets a week" v={least ? least.name : '—'} s={least ? `${least.total} sets` : undefined} />
        <Stat l="⬜ Not in the plan" v={idle.length} s={idle.join(', ') || 'every muscle is trained'} />
      </Stats>
      <Card title="🔥 Muscle balance: sets planned each week">
        <div className="tw"><table className="heat">
          <thead><tr><th>Muscle</th>{days.map((d) => <th key={d}>{d}</th>)}<th>Week</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.name}><th scope="row">{r.name}</th>
              {days.map((d) => { const n = r.byDay[d] || 0, pct = n ? 15 + Math.round((n / top) * 70) : 0; return (
                <td key={d} title={`${r.name}, ${DAY_NAMES[d]}: ${n} set${n === 1 ? '' : 's'}`} style={n ? { background: `color-mix(in srgb, var(--ac) ${pct}%, var(--sf))`, color: pct >= 50 ? 'var(--acx,#fff)' : 'var(--tx)' } : undefined}>{n || ''}</td>
              ); })}
              <td className="heat-t">{r.total}</td></tr>
          ))}</tbody>
        </table></div>
        <p className="mu" style={{ margin: '8px 0 0', fontSize: 12 }}>Darker means more sets. Sub-muscles count under their main muscle, warm-up and cool-down count every day, and an exercise with no sets entered counts as one. It shows your plan, not what you logged.</p>
      </Card>
    </>
  );
}

/** 🏃 Physical: the workout plan and the body log, a tab each. */
export function Physical() {
  return <Tabbed label="🏋️ Workout plan" main={<Workout />} more={[['⚖️ Physical logger', <PhysicalLogger key="log" />], ['🏋️ Equipment', <FitnessEquipment key="equipment" />], ['💪 Muscles', <Muscles key="muscles" />], ['🔥 Muscle balance', <MuscleHeatmap key="heat" />], ['🏋️ Exercises', <AllExercises key="exer" />], ['😴 Sleep', <SleepTab key="sleep" />], ['❤️ Health Connect', <HealthConnectTab key="hc" />]]} />;
}

/** 🏋️ Physical › Equipment: budget items filed under Physical Fitness › Fitness Equipment. */
function FitnessEquipment() {
  const { list } = useStore();
  const equipment = list('bud').filter((item: any) => [item.cat, item.catWork].some((value) => {
    const parts = String(value || '').split(/[›>]/).map((part) => part.trim()).filter(Boolean);
    return parts.length > 1 && parts[0].toLowerCase() === 'physical fitness' && /equipment$/i.test(parts.at(-1) || '');
  })).sort((a: any, b: any) => (+a.ord || 0) - (+b.ord || 0) || String(a.name || '').localeCompare(String(b.name || '')));

  return <Card title="🏋️ Fitness equipment">
    {!equipment.length ? <Empty>No budget items are filed under Physical Fitness → Equipment yet. Add or recategorize items in Budget.</Empty> : (
      <div className="diet-ingredients">
        {equipment.map((item: any) => {
          const quantity = +item.qty || 0, buyQty = +item.buyQty || 0, unit = String(item.buyUnit || '').trim();
          const amount = buyQty || unit ? `${quantity > 1 ? `${quantity} × ` : ''}${buyQty || ''}${unit ? ` ${unit}` : ''}`.trim() : quantity ? String(quantity) : '';
          return <div className="diet-ingredient" key={item.id}>
            {item.photo ? <AttImg att={item.photo} alt={item.name || 'Equipment'} className="diet-ingredient-photo" /> : <span className="diet-ingredient-photo diet-ingredient-placeholder" aria-hidden="true">🏋️</span>}
            <span className="diet-ingredient-name">{item.name || 'Untitled item'}</span>
            {amount ? <small className="mu">{amount}</small> : null}
          </div>;
        })}
      </div>
    )}
  </Card>;
}

/** 🏋️ Today's workout plan in short (Overview), in the same exercise order as Physical. */
export function TodayWorkoutPanel({ onOpen }: { onOpen: () => void }) {
  const { S, list } = useStore();
  const td = todayName();
  const rows = list('wp');
  const plan = [EVERY_DAY, td, COOL_DOWN].flatMap((day) => rows.filter((r: any) => r.day === day).sort(compareWorkoutOrder));
  const groups: { name: string; rows: any[] }[] = [];
  for (const row of plan) {
    const name = row.day === COOL_DOWN ? '🧊 Cool-down' : row.phase || row.mus || 'Exercises';
    const last = groups.at(-1);
    if (last?.name === name) last.rows.push(row);
    else groups.push({ name, rows: [row] });
  }
  const muscles = (Array.isArray(S.wpDays?.[td]) ? S.wpDays[td] : [...new Set(plan.map((r: any) => r.mus).filter(Boolean))]).join(' + ');
  return (
    <section className="card ov-sec" aria-label="Today’s workout plan">
      <div className="ov-h"><h3>🏋️ Today’s workout plan{muscles ? <span className="mu"> · {muscles}</span> : null}</h3><button type="button" className="fclear" onClick={onOpen}>Open →</button></div>
      {plan.length ? groups.map(({ name: g, rows: rs }) => (
        <div key={rs[0].id} className="ov-wo">
          <div className="hdiv ov-div" role="separator"><span>{g} ({rs.length})</span></div>
          <ul className="ov-list">{rs.map((r: any) => <li key={r.id} className="ov-row ov-sched-row"><span className="ov-sched-t">{r.ex || 'Exercise'}</span>{r.mus && g !== r.mus ? <small className="mu">💪 {r.mus}</small> : null}{+r.dur ? <small className="mu">⏱️ {fmtMins(+r.dur)}</small> : null}</li>)}</ul>
        </div>
      )) : <p className="mu">Rest day: nothing in the workout plan for {td}.</p>}
    </section>
  );
}

export function Workout() {
  const { S, list, add, patch, transaction, readOnly } = useStore();
  const td = todayName();
  const tomorrowDate = new Date();
  tomorrowDate.setHours(12, 0, 0, 0);
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrow = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][tomorrowDate.getDay()];
  const tomorrowKey = ld(tomorrowDate);
  const all = list('wp'), days = new Set(all.map((r: any) => r.day)).size;
  const plan = [EVERY_DAY, td, COOL_DOWN].flatMap((day) => all.filter((r: any) => r.day === day).sort(compareWorkoutOrder));
  const planApi = useRef<{ add: (defaults?: Record<string, string>) => void; edit: (r: any) => void; remove: (r: any) => void } | null>(null);
  const [ptab, setPtab] = useState<'today' | 'tomorrow' | 'week' | 'muscle' | 'manage' | 'an'>('today');
  const [weekOverview, setWeekOverview] = useState(true);
  const emptyDays = weekDays().filter((day) => !all.some((row: any) => row.day === day));
  useExercisesFromPlan();
  const moveExercise = (source: number, target: number) => {
    if (readOnly) return;
    const changes = moveWorkoutExercise(all, source, target);
    if (!changes.length) return;
    const save = () => changes.forEach(({ id, ord }) => patch('wp', id, { ord }));
    if (transaction) transaction(save); else save();
  };
  // picking an exercise fills in its muscle; a new one joins Exercises
  const fillExercise = (form: HTMLFormElement, name: string) => {
    if (name !== 'ex') return;
    const el = form.elements as any, x = list('exer').find((y: any) => same(y.name, el.namedItem('ex')?.value));
    const box = el.namedItem('mus');
    if (x?.mus && box && !box.value) setFieldValue(box, x.mus);
    // and how it's done (equipment or bodyweight)
    const via = el.namedItem('via');
    if (x?.via && via && !via.value) { via.value = x.via; via.dispatchEvent(new Event('change', { bubbles: true })); }
    // and its equipment, when it has some
    if ([].concat(x?.equip || []).length && !chipValues(form, 'equip').length) setChipValues(form, 'equip', [].concat(x.equip).map(String));
    // its type: a saved yoga pose is Yoga, a saved physical exercise is Physical exercise
    const y = list('yoga').find((z: any) => same(z.name, el.namedItem('ex')?.value));
    const type = el.namedItem('etype');
    if (type && (x || y)) { type.value = y && !x ? 'Yoga' : 'Physical exercise'; type.dispatchEvent(new Event('change', { bubbles: true })); }
  };
  // a new name joins the list for its type: 🧘 Yoga or 💪 Physical exercises (Other stays in the plan only)
  const toExercises = (r: any) => {
    const name = String(r.ex || '').trim();
    if (!name || r.etype === 'Other') return;
    if (r.etype === 'Yoga') {
      if (!list('yoga').some((y: any) => same(y.name, name))) add('yoga', { id: Date.now() + 31, name, focus: r.mus ? [r.mus] : [], created: new Date().toISOString() });
      return;
    }
    const x = list('exer').find((y: any) => same(y.name, r.ex));
    if (x && r.via && !x.via) patch('exer', x.id, { via: r.via, ...([].concat(r.equip || []).length && ![].concat(x.equip || []).length ? { equip: r.equip } : {}) });
    else if (x && [].concat(r.equip || []).length && ![].concat(x.equip || []).length) patch('exer', x.id, { equip: r.equip });
    if (!x && !list('yoga').some((y: any) => same(y.name, r.ex))) add('exer', { id: Date.now() + 30, name: String(r.ex).trim(), mus: r.mus || '', via: r.via || '', equip: [].concat(r.equip || []), created: new Date().toISOString() });
  };
  return (
        <>
          <div className="sub" role="tablist" aria-label="Workout plan">
            <button role="tab" aria-selected={ptab === 'today'} className={ptab === 'today' ? 'on' : ''} onClick={() => setPtab('today')}>☀️ Today ({plan.length})</button>
            <button role="tab" aria-selected={ptab === 'tomorrow'} className={ptab === 'tomorrow' ? 'on' : ''} onClick={() => setPtab('tomorrow')}>🌅 Tomorrow ({list('wp').filter((r: any) => onDay(r, tomorrow)).length})</button>
            <button role="tab" aria-selected={ptab === 'week'} className={ptab === 'week' ? 'on' : ''} onClick={() => setPtab('week')}>📅 Workout plan</button>
            <button role="tab" aria-selected={ptab === 'muscle'} className={ptab === 'muscle' ? 'on' : ''} onClick={() => setPtab('muscle')}>💪 Muscle plan</button>
            <button role="tab" aria-selected={ptab === 'manage'} className={ptab === 'manage' ? 'on' : ''} onClick={() => setPtab('manage')}>🛠️ Manage plan ({all.length})</button>
            <button role="tab" aria-selected={ptab === 'an'} className={ptab === 'an' ? 'on' : ''} onClick={() => setPtab('an')}>📊 Analytics</button>
          </div>
          {ptab === 'an' ? <Stats>
            <Stat l={`Today (${td})`} v={plan.length ? plan.map((r: any) => r.ex).join(', ') : 'Rest day'} s={(Array.isArray(S[WP_DAYS]?.[td]) ? S[WP_DAYS][td] : [...new Set(plan.map((r: any) => r.mus).filter(Boolean))]).join(' + ') || undefined} />
            <Stat l="Planned this week" v={`${all.length} exercise${all.length === 1 ? '' : 's'}`} s={`over ${days} day${days === 1 ? '' : 's'}`} />
          </Stats> : null}
          {ptab === 'today' ? <PlanVia date={today()} dayLabel="Today" /> : ptab === 'tomorrow' ? <PlanVia date={tomorrowKey} dayLabel="Tomorrow" /> : null}
          {ptab === 'today' || ptab === 'tomorrow' ? <WeekPlan key={ptab} only={ptab === 'today' ? td : tomorrow} date={ptab === 'tomorrow' ? tomorrowKey : undefined} via={ptab === 'today' ? viaOn(S, today()) : viaOn(S, tomorrowKey)} onMove={moveExercise} onAdd={(day, mus) => planApi.current?.add({ day, phase: day === EVERY_DAY ? 'Warm-up' : day === COOL_DOWN ? 'Stretching' : 'Workout', ...(mus ? { mus } : {}) })} onEdit={(r) => planApi.current?.edit(r)} onDelete={(r) => planApi.current?.remove(r)} /> : null}
          {ptab === 'muscle' ? <MusclePlan /> : null}
          {ptab === 'week' ? <button type="button" className="fclear" aria-pressed={!weekOverview} onClick={() => setWeekOverview(!weekOverview)}>{weekOverview ? 'Full plan' : 'Week at a glance'}</button> : null}
          {ptab === 'week' && weekOverview ? <WeekPlan
            onMove={moveExercise}
            onAdd={(day, mus) => planApi.current?.add({ day, phase: day === EVERY_DAY ? 'Warm-up' : day === COOL_DOWN ? 'Stretching' : 'Workout', ...(mus ? { mus } : {}) })}
            onEdit={(r) => planApi.current?.edit(r)}
            onDelete={(r) => planApi.current?.remove(r)}
          /> : null}
          <div className={ptab === 'manage' || (ptab === 'week' && !weekOverview) ? undefined : 'crud-popups-only'}>
          <Crud k="wp" empty="Build your weekly plan." editable photoInTitle galleryPhotoFallback={(r) => workoutPhoto(r, list)} confirmDelete="exercise" reorderable dayBreak="day" dayReorder={{ days: [EVERY_DAY, ...weekDays(), COOL_DOWN], compare: compareWorkoutOrder, move: moveExercise }} dayBreakLabel={(r) => DAY_NAMES[r.day] || r.day} dayBreakDetail={(r) => <WorkoutDayMuscles names={workoutTargets(r.day, S[WP_DAYS] || {}, all)} />} dayBreakAction={(r) => <PickExercise day={r.day} compact />} onChange={fillExercise} onAdded={toExercises} onEdited={(_, r) => toExercises(r)} controller={(api) => (planApi.current = api)} />
          </div>
          {ptab === 'week' && !weekOverview ? emptyDays.map((day) => (
            <div key={day} className="hdiv day-divider" role="group" aria-label={`${DAY_NAMES[day]} workout plan`}>
              <span>{DAY_NAMES[day]}</span><WorkoutDayMuscles names={workoutTargets(day, S[WP_DAYS] || {}, all)} /><span className="day-divider-action"><PickExercise day={day} compact /></span>
            </div>
          )) : null}
        </>
  );
}


/* ---------- Physical logger: height once a year, weight once a week ---------- */

// waist ÷ height: under 0.5 is the usual healthy cut-off
const whtrLabel = (v: number) => (v < 0.4 ? ['Very low', 'high'] : v < 0.5 ? ['Healthy', 'ok'] : v < 0.6 ? ['Increased risk', 'high'] : ['High risk', 'low']);
const bmiLabel = (v: number) => (v < 18.5 ? 'Underweight' : v < 25 ? 'Healthy range' : v < 30 ? 'Overweight' : 'Obese');
const newest = (rows: any[]) => rows.slice().sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
/** The first day (Settings › Start week on) of the week a date falls in. */
const weekOf = weekStartOf;

/** Latest height and weight, and BMI from them (used by the Overview card too). */
export function useBody() {
  const { list } = useStore();
  const hs = newest(list('ht')), ws = newest(list('wt'));
  const h = hs[0], w = ws[0];
  const bmi = h?.h && w?.w ? w.w / Math.pow(h.h / 100, 2) : 0;
  // the height on a date: the last one logged by then (or the first ever, for weigh-ins before any height)
  const heightOn = (d: string) => hs.find((x: any) => x.date <= d)?.h || hs[hs.length - 1]?.h || 0;
  const whtrOf = (r: any) => (r?.wa && heightOn(r.date) ? r.wa / heightOn(r.date) : 0);
  return { hs, ws, h, w, bmi, whtrOf };
}

/**
 * Recommended sleep for an age, in hours (American Academy of Sleep Medicine / National Sleep Foundation);
 * adults' 7–9 when the date of birth isn't set.
 */
export function sleepNeed(dob?: string): { lo: number; hi: number; who: string } {
  if (!dob) return { lo: 7, hi: 9, who: 'adults' };
  const age = (Date.now() - new Date(dob + 'T12:00').getTime()) / (365.25 * 864e5);
  if (age < 3) return { lo: 11, hi: 14, who: 'ages 1–2' };
  if (age < 6) return { lo: 10, hi: 13, who: 'ages 3–5' };
  if (age < 13) return { lo: 9, hi: 12, who: 'ages 6–12' };
  if (age < 18) return { lo: 8, hi: 10, who: 'ages 13–17' };
  if (age < 65) return { lo: 7, hi: 9, who: 'ages 18–64' };
  return { lo: 7, hi: 8, who: 'ages 65+' };
}
/** Time Tracker entries that are sleep: the Sleep category, or "sleep" / "nap" in the task. */
export const isSleep = (r: any) => /sleep/i.test(String(r.cat || '')) || /\b(sleep|slept|nap)\b/i.test(String(r.task || ''));

/** Last 7 nights of sleep from the Time Tracker against the recommended hours (a night counts on the day sleep started). */
function SleepLog() {
  const { S, list } = useStore();
  const nav = useContext(NavCtx);
  const need = sleepNeed(S.me?.dob);
  const by: Record<string, number> = {};
  list('tt').filter(isSleep).forEach((r: any) => { if (r.date) by[r.date] = (by[r.date] || 0) + minsOf(r); });
  const nights = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - 1 - i); return ld(d); });
  const logged = nights.filter((d) => by[d]);
  const avg = logged.length ? logged.reduce((a, d) => a + by[d], 0) / logged.length : 0;
  const verdict = (m: number) => (m < need.lo * 60 ? ['low', '↓ Too little'] : m > need.hi * 60 ? ['high', '↑ More than needed'] : ['ok', '✓ In range']);
  const max = Math.max(need.hi * 60 + 60, ...nights.map((d) => by[d] || 0));
  return (
    <section className="sleep">
      <h3>😴 Sleep <span className="mu">· from Time Tracker</span></h3>
      <p className="mu" style={{ margin: '0 0 10px', fontSize: 13 }}>
        Recommended: <b style={{ color: 'var(--tx)' }}>{need.lo}–{need.hi} hours</b> a night ({need.who}{S.me?.dob ? '' : ' — add your date of birth in Profile for your age'}).
        {logged.length ? <> Last 7 nights: average <b style={{ color: 'var(--tx)' }}>{fmtDur(avg)}</b> · <span className={'sl-' + verdict(avg)[0]}>{verdict(avg)[1]}</span></> : null}
      </p>
      {logged.length ? (
        <div className="sl-rows">
          {nights.map((d) => {
            const m = by[d] || 0, v = verdict(m);
            return (
              <div key={d} className="sl-row">
                <span className="sl-d">{new Date(d + 'T12:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                <span className="sl-bar" title={`Recommended ${need.lo}–${need.hi} h`}>
                  <i className="sl-need" style={{ left: `${((need.lo * 60) / max) * 100}%`, width: `${(((need.hi - need.lo) * 60) / max) * 100}%` }} />
                  {m ? <i className={'sl-fill sl-' + v[0]} style={{ width: `${(m / max) * 100}%` }} /> : null}
                </span>
                <span className="sl-v">{m ? <>{fmtDur(m)} <span className={'sl-' + v[0]}>{v[1].split(' ')[0]}</span></> : <span className="mu">Not logged</span>}</span>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="mu" style={{ fontSize: 13 }}>No sleep in the Time Tracker for the last 7 nights. Log it there with the 😴 Sleep category (e.g. 23:00 – 07:00).</p>
      )}
      <button type="button" className="fclear" style={{ marginTop: 8 }} onClick={() => nav('timer', 'x')}>⏱️ Open Time Logger</button>
    </section>
  );
}

/* ---------- Weekly progress photos: front, back, left, right; kept in the Photos tab's "Progress photos" album ---------- */

export const PROGRESS_ALBUM = 'Progress photos';
const POSES: [string, string][] = [['front', 'Front'], ['back', 'Back'], ['left', 'Left side'], ['right', 'Right side']];

function ProgressPhotos() {
  const { photos, reload } = usePhotos();
  const nav = useContext(NavCtx);
  const [busy, setBusy] = useState('');
  const [view, setView] = useState<any>(null);
  const viewSrc = useFullSrc(view);
  const t = today(), thisWeek = weekOf(t);
  const mine = (photos || []).filter((x) => x.album === PROGRESS_ALBUM && x.pose);
  // weeks with photos, newest first, plus this week so its empty slots can be filled
  const weeks = [...new Set([thisWeek, ...mine.map((x) => weekOf(x.date))])].sort().reverse();
  const at = (wk: string, pose: string) => mine.filter((x) => weekOf(x.date) === wk && x.pose === pose).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)[0];
  const done = POSES.filter(([p]) => at(thisWeek, p)).length;

  const upload = async (file: File | undefined, pose: string, label: string, wk: string) => {
    if (!file || !file.type.startsWith('image/')) return;
    setBusy(wk + pose);
    try {
      const s = await shrinkImage(file);
      // a photo for a past week is dated that week's first day; this week's, today
      const date = wk === thisWeek ? t : wk;
      const old = at(wk, pose);
      await photoDB.put({ id: Date.now(), album: PROGRESS_ALBUM, date, pose, caption: `${label} · week of ${fmtDate(wk)}`, tags: ['progress', pose], data: s.data, th: s.th });
      if (old) await photoDB.remove(old.id); // one photo per angle per week: a new one replaces it
      await reload();
    } finally { setBusy(''); }
  };

  return (
    <section className="prog">
      <h3>📸 Progress photos <span className="mu">· once a week</span></h3>
      <p className={'plog-due' + (done < 4 ? ' due' : '')}>{done === 4 ? '✓ All 4 photos taken this week' : `⏰ ${4 - done} of 4 photos left for this week (${POSES.filter(([p]) => !at(thisWeek, p)).map(([, l]) => l.toLowerCase()).join(', ')})`}</p>
      {photos === null ? <p className="mu">Loading…</p> : (
        <div className="prog-weeks">
          {weeks.slice(0, 8).map((wk) => (
            <div key={wk}>
              <div className="prog-wk">{wk === thisWeek ? 'This week' : `Week of ${fmtDate(wk)}`}</div>
              <div className="prog-row">
                {POSES.map(([pose, label]) => {
                  const x = at(wk, pose);
                  return (
                    <label key={pose} className={'prog-slot' + (x ? ' has' : '')} title={x ? `${label} — click to view` : `Add ${label.toLowerCase()} photo`}>
                      {x ? (
                        <button type="button" onClick={(e) => { e.preventDefault(); setView(x); }}><img src={x.th || x.data} alt={label} /></button>
                      ) : (
                        <>
                          <span>{busy === wk + pose ? '…' : '＋'}</span>
                          <input type="file" accept="image/*" hidden onChange={(e) => { upload(e.target.files?.[0], pose, label, wk); e.target.value = ''; }} />
                        </>
                      )}
                      <small>{label}</small>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
      <p className="mu" style={{ fontSize: 12, margin: '8px 0 0' }}>
        Same spot, light and pose each week makes changes easier to see. The photos are kept in your account, in the <button type="button" className="lk" onClick={() => nav('photos', 'x')}>Photos tab</button> album “{PROGRESS_ALBUM}”.
      </p>
      {view ? (
        <div className="lbw">
          <button className="lbk" aria-label="Close" onClick={() => setView(null)} />
          <div className="lbp">
            <img src={viewSrc} alt={view.caption} />
            <p><b>{view.caption}</b> · {fmtDate(view.date)}</p>
            <label className="btn" style={{ display: 'inline-block', cursor: 'pointer' }}>
              Replace<input type="file" accept="image/*" hidden onChange={(e) => { const p = POSES.find(([k]) => k === view.pose)!; upload(e.target.files?.[0], p[0], p[1], weekOf(view.date)); setView(null); }} />
            </label>{' '}
            <button className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={() => setView(null)}>Close</button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

/* ---------- Daily steps: a log per day against the step goal in Settings › Diet & activity goals ---------- */

function Steps() {
  const { S, list } = useStore();
  const goal = +S.stepGoal || 10000;
  const t = today();
  const by: Record<string, number> = {};
  // a day with Health Connect's count uses it, else the steps you logged
  Object.assign(by, stepsByDay(list('stp')));
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - i); return ld(d); });
  const logged = days.filter((d) => by[d]);
  const avg = logged.length ? logged.reduce((a, d) => a + by[d], 0) / logged.length : 0;
  const max = Math.max(goal * 1.25, ...days.map((d) => by[d] || 0));
  const n = (v: number) => Math.round(v).toLocaleString('en-IN');
  return (
    <section className="sleep">
      <h3>👟 Steps <span className="mu">· every day</span></h3>
      <p className={'plog-due' + (by[t] ? '' : ' due')}>{by[t] ? `✓ ${n(by[t])} steps today${by[t] >= goal ? ' — goal reached 🎉' : ` — ${n(goal - by[t])} to go`}` : '⏰ Log today’s steps (from your phone or watch)'}</p>
      <p className="mu" style={{ margin: '0 0 10px', fontSize: 13 }}>
        Goal: <b style={{ color: 'var(--tx)' }}>{n(goal)} steps</b> a day.{logged.length ? <> Last 7 days: average <b style={{ color: 'var(--tx)' }}>{n(avg)}</b> · goal met on {logged.filter((d) => by[d] >= goal).length} of 7 days</> : null}
      </p>
      {logged.length ? (
        <div className="sl-rows">
          {days.map((d) => {
            const v = by[d] || 0, ok = v >= goal;
            return (
              <div key={d} className="sl-row">
                <span className="sl-d">{d === t ? 'Today' : new Date(d + 'T12:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                <span className="sl-bar" title={`Goal ${n(goal)}`}>
                  <i className="sl-need" style={{ left: `${(goal / max) * 100}%`, width: '2px', background: 'var(--tx)', opacity: 0.4 }} />
                  {v ? <i className={'sl-fill ' + (ok ? 'sl-ok' : 'sl-high')} style={{ width: `${(v / max) * 100}%` }} /> : null}
                </span>
                <span className="sl-v">{v ? <>{n(v)} {ok ? <span className="sl-ok">✓</span> : null}</> : <span className="mu">Not logged</span>}</span>
              </div>
            );
          })}
        </div>
      ) : null}
      <div style={{ marginTop: 10 }}>
        <Crud k="stp" empty="No steps logged yet." editable confirmDelete="step entry" addLabel="Log steps" />
      </div>
    </section>
  );
}

export function PhysicalLogger() {
  const { ws, h, w, bmi, whtrOf } = useBody();
  const waists = ws.filter((x: any) => x.wa), lastWaist = waists[0], whtr = whtrOf(lastWaist);
  const waistChange = waists[1] ? lastWaist.wa - waists[1].wa : 0;
  const whtrCell = (r: any) => { const v = whtrOf(r); if (!v) return null; const [l, c] = whtrLabel(v); return <span>{v.toFixed(2)} <span className={'sl-' + c}>{l}</span></span>; };
  const t = today();
  const heightDue = !h || h.date.slice(0, 4) !== t.slice(0, 4);
  const weightDue = !w || weekOf(w.date) !== weekOf(t);
  const prevW = ws[1], change = w && prevW ? w.w - prevW.w : 0;
  // weight change from the entry before, shown next to each weight
  const delta = (r: any) => { const i = ws.findIndex((x: any) => x.id === r.id), p = ws[i + 1]; if (!p) return null; const d = r.w - p.w; return d ? <span style={{ color: d > 0 ? 'var(--rd)' : '#1f9d55' }}>{d > 0 ? '+' : ''}{d.toFixed(1)} kg</span> : '±0'; };

  const analytics = (
    <Stats>
      <Stat l="Height" v={h ? `${h.h} cm` : '–'} s={h ? `Measured ${fmtDate(h.date)}` : 'Not logged yet'} />
      <Stat l="Weight" v={w ? `${w.w} kg` : '–'} s={w ? (prevW ? `${change > 0 ? '+' : ''}${change.toFixed(1)} kg vs ${fmtDate(prevW.date)}` : `Weighed ${fmtDate(w.date)}`) : 'Not logged yet'} />
      <Stat l="BMI" v={bmi ? bmi.toFixed(1) : '–'} s={bmi ? bmiLabel(bmi) : 'Needs a height and a weight'} />
      <Stat l="Waist circumference" v={lastWaist ? `${lastWaist.wa} cm` : '–'} s={lastWaist ? (waists[1] ? `${waistChange > 0 ? '+' : ''}${waistChange.toFixed(1)} cm vs ${fmtDate(waists[1].date)}` : `Measured ${fmtDate(lastWaist.date)}`) : 'Add your waist to a weekly log'} />
      <Stat l="Waist-to-height" v={whtr ? whtr.toFixed(2) : '–'} s={whtr ? `${whtrLabel(whtr)[0]} (under 0.5 is healthy) · ${fmtDate(lastWaist.date)}` : 'Add your waist to a weekly log'} />
      <Stat l="Weigh-ins" v={ws.length} s={ws.length > 1 ? `Since ${fmtDate(ws[ws.length - 1].date)}` : ''} />
    </Stats>
  );

  return (
    <Tabbed
      label="Physical Logger"
      more={[['⚖️ Weight & waist', (
        <div className="plog">
          <section>
            <h3>⚖️ Weight &amp; waist <span className="mu">· once a week</span></h3>
            <p className={'plog-due' + (weightDue ? ' due' : '')}>{weightDue ? '⏰ Weigh yourself for this week' : `✓ Logged this week (${fmtDate(w.date)})`}</p>
            <Crud k="wt" empty="No weight logged yet." editable confirmDelete="weight" addLabel="Log weight" extra={[{ l: 'Change', ic: '↕️', cell: delta, after: 'w' }, { l: 'Waist-to-height', ic: '📏', cell: whtrCell, after: 'wa' }]} />
            <p className="mu" style={{ fontSize: 12, margin: '6px 0 0' }}>Waist-to-height ratio = waist ÷ height, both in cm, using the height you had logged then. Measure your waist at the navel, relaxed. Under 0.5 is the usual healthy cut-off.</p>
          </section>
        </div>
      )]]}
      main={
        <>
          {analytics}
          <div className="plog">
            <section>
              <h3>📏 Height <span className="mu">· once a year</span></h3>
              <p className={'plog-due' + (heightDue ? ' due' : '')}>{heightDue ? `⏰ Measure your height for ${t.slice(0, 4)}` : `✓ Logged for ${t.slice(0, 4)} (${fmtDate(h.date)})`}</p>
              <Crud k="ht" empty="No height logged yet." editable confirmDelete="height" addLabel="Log height" defaults={h ? { h: String(h.h) } : undefined} />
            </section>
          </div>
          <Steps />
          <ProgressPhotos />
          <SleepLog />
          <p className="mu" style={{ fontSize: 12 }}>BMI, waist-to-height and sleep ranges are general guidance, not medical advice.</p>
        </>
      }
    />
  );
}

/**
 * 😴 Physical › Sleep: your sleep from the Time Tracker (entries in the Sleep category, or named sleep / nap): last
 * night, averages, usual bedtime and wake-up, how steady they are, sleep debt against your goal, and what stands out.
 * 😴 Going to sleep starts the timer; stop it when you wake up.
 */
function SleepTab() {
  const { S, list, add, setKey } = useStore();
  const goalH = +S.prof?.sleepGoal > 0 ? +S.prof.sleepGoal : 8;
  const r = sleepReport(list('tt'), today(), goalH);
  const run = S[RUN_KEY];
  const asleep = !!run && isSleepEntry(run);
  const hm = (m: number) => fmtDur(Math.round(m));
  const clock = (m: number | null) => {
    if (m === null) return '—';
    const d = new Date(2000, 0, 1, Math.floor(m / 60), m % 60);
    return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  };
  const goal = goalH * 60;
  // what stands out, in plain words
  const notes: string[] = [];
  if (r.loggedWeek) {
    if (r.shortNights) notes.push(`😪 ${r.shortNights} of the last ${r.loggedWeek} logged nights were short of your ${goalH} h goal.`);
    else notes.push(`✅ Every logged night this week reached about ${goalH} h.`);
    if (r.debtWeek >= 60) notes.push(`💤 Sleep debt this week: ${hm(r.debtWeek)}. An earlier night or two pays it back better than one long lie-in.`);
  }
  if (r.nights.length >= 4) {
    if (r.spread > 60) notes.push(`🕰️ Your bedtime moves around by about ${hm(r.spread)}. A steadier bedtime (even at weekends) tends to make sleep come easier.`);
    else notes.push(`🕰️ Steady bedtime: within about ${hm(r.spread)} most nights.`);
    const wk = ['Sat', 'Sun'].map((d) => r.weekdayAvg[d]).filter(Boolean) as number[], wd = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map((d) => r.weekdayAvg[d]).filter(Boolean) as number[];
    if (wk.length && wd.length) {
      const diff = wk.reduce((a, b) => a + b, 0) / wk.length - wd.reduce((a, b) => a + b, 0) / wd.length;
      if (diff >= 1) notes.push(`📅 Weekends run about ${diff.toFixed(1)} h longer than weekdays: a sign of catching up on the week.`);
    }
  }
  if (r.naps.count) notes.push(`🛋️ ${r.naps.count} nap${r.naps.count === 1 ? '' : 's'} this week (${hm(r.naps.mins)}).`);
  const last14 = Array.from({ length: 14 }, (_, i) => { const d = new Date(today() + 'T12:00'); d.setDate(d.getDate() - 13 + i); return ld(d); });
  const nightly: Record<string, number> = {};
  last14.forEach((d) => { const n = r.nights.find((x) => x.wake === d); if (n) nightly[fmtDate(d)] = Math.round((n.mins / 60) * 10) / 10; });
  return (
    <>
      <div className="lbar" style={{ alignItems: 'center', marginBottom: 12 }}>
        {asleep ? <span className="tag">😴 Sleeping since {clock(new Date(run.start).getHours() * 60 + new Date(run.start).getMinutes())}: stop the timer when you wake up</span>
          : <button type="button" className="btn" onClick={() => startTimerFor('Sleep', 'Sleep', '', run, add, setKey)}>😴 Going to sleep</button>}
        <label style={{ display: 'inline-flex', gap: 6, alignItems: 'center', fontSize: 13 }}>🎯 Goal
          <input type="number" min={4} max={12} step={0.5} defaultValue={goalH} style={{ width: 70 }} aria-label="Sleep goal (hours a night)"
            onBlur={(e) => { const v = +e.target.value; if (v >= 4 && v <= 12 && v !== goalH) setKey('prof', { ...(S.prof || {}), sleepGoal: v }); }} /> h a night
        </label>
      </div>
      {!r.nights.length && !r.last ? (
        <Empty>No sleep tracked yet. Tap 😴 Going to sleep at bedtime (or add a Time Tracker entry in the Sleep category), and stop it when you wake up: your sleep analysis builds up here.</Empty>
      ) : (
        <>
          <Stats>
            <Stat l="🌙 Last night" v={r.last ? hm(r.last.mins) : '—'} s={r.last ? `${clock(r.last.bed)} → ${clock(r.last.up)}` : ''} />
            <Stat l="📅 7-day average" v={r.avgWeek ? hm(r.avgWeek) : '—'} s={r.avgWeek ? `${r.avgWeek >= goal ? '✅ at' : '⚠️ under'} your ${goalH} h goal` : ''} />
            <Stat l="🗓️ 30-day average" v={r.avgMonth ? hm(r.avgMonth) : '—'} s={`${r.nights.length} night${r.nights.length === 1 ? '' : 's'} logged`} />
            <Stat l="🛏️ Usual bedtime" v={clock(r.bedtime)} s={`⏰ up at ${clock(r.wakeup)}`} />
            <Stat l="💤 Sleep debt (7 days)" v={r.debtWeek ? hm(r.debtWeek) : 'None'} />
          </Stats>
          {notes.length ? <Card title="💡 What stands out"><ul className="sleep-notes">{notes.map((n) => <li key={n}>{n}</li>)}</ul></Card> : null}
          <div className="pie-grid">
            {Object.keys(nightly).length ? <Card><Pie title="🌙 Hours slept, last 14 nights" data={nightly} mode="bar" /></Card> : null}
            {Object.keys(r.weekdayAvg).length > 1 ? <Card><Pie title="📅 Average hours by weekday (morning)" data={r.weekdayAvg} mode="bar" /></Card> : null}
          </div>
          <Card title="🛏️ Nights">
            <table className="sleep-tbl"><thead><tr><th>Morning</th><th>Bed</th><th>Up</th><th>Slept</th></tr></thead>
              <tbody>{r.nights.slice(0, 30).map((n) => <tr key={n.wake}><td>{fmtDate(n.wake)}</td><td>{clock(n.bed)}</td><td>{clock(n.up)}</td><td className={n.mins < goal - 30 ? 'short' : undefined}>{hm(n.mins)}</td></tr>)}</tbody>
            </table>
          </Card>
        </>
      )}
    </>
  );
}
