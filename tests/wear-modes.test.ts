// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const S: any = {
  prof: {},
  clothing: { Monday: { w1: 'Blue', def: 'Blue' } },
  clothLinks: { 'Monday:w1': ['1'], 'workout/Monday:w1': ['2'] },
};
const data: Record<string, any[]> = {
  bud: [
    { id: 1, name: 'Blue shirt', cat: 'Clothing & Accessories' },
    { id: 2, name: 'Gym tee', cat: 'Clothing & Accessories' },
    { id: 3, name: 'Beard oil', cat: 'Hygiene & Grooming' },
    { id: 4, name: 'Rice', cat: 'Groceries' },
  ],
};
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey: (k: string, v: any) => { S[k] = v; }, replaceAll() {}, vault: 'off' }) }));

it('👕 Wear: a mode for what you dress for; the colours stay, each mode has its own linked items', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  const { Clothing, WEAR_MODES } = await import('@/components/pages/lists');
  expect(WEAR_MODES.map(([, l]) => l)).toEqual(['👕 Casual wear', '👔 Formal workwear', '💼 Work wear', '🎉 Festive wear', '🏋️ Workout wear', '😴 Sleepwear']);
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Clothing)); });
  // (it opens on 📅 Today) → 👕 Wear
  await act(async () => { ([...el.querySelectorAll('[role=tab], .sub button')].find((b) => (b.textContent || '').trim() === '👕 Wear') as HTMLButtonElement).click(); });
  const cell = () => el.querySelectorAll('table.cloth tbody tr:first-child td')[1] as HTMLElement; // Monday, 1st week (after Default)
  expect(cell().textContent).toContain('Blue'); expect(cell().textContent).toContain('Blue shirt');
  await act(async () => { ([...el.querySelectorAll('.wear-modes button')].find((b) => /Workout/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(cell().textContent).toContain('Blue'); // same colour
  expect(cell().textContent).toContain('Gym tee'); expect(cell().textContent).not.toContain('Blue shirt');
  // 🔗 links from clothing and from Hygiene & Grooming (not groceries)
  await act(async () => { (cell().querySelector('.cloth-link') as HTMLButtonElement).click(); });
  const pick = document.body.textContent || '';
  expect(pick).toContain('Beard oil'); expect(pick).not.toContain('Rice');
});

it('🎨 Colour plan: one top / bottom colour plan for every kind of wear; 👕 Wear only links items', async () => {
  const { Clothing } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Clothing)); });
  await act(async () => { ([...el.querySelectorAll('[role=tab], .sub button')].find((b) => /Colour plan/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(el.querySelector('.wear-modes')).toBeNull(); // no modes here: the colours are for all of them
  expect(el.querySelector('.cloth-link')).toBeNull();
  const cell = el.querySelectorAll('table.cloth tbody tr:first-child td')[1] as HTMLElement;
  await act(async () => { cell.click(); });
  expect(cell.querySelector('input[aria-label$="top colour"]')).toBeTruthy();
});

it('🔎 the 🔗 linking pop-up has a search box', async () => {
  const { Clothing } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Clothing)); });
  await act(async () => { ([...el.querySelectorAll('[role=tab], .sub button')].find((b) => (b.textContent || '').trim() === '👕 Wear') as HTMLButtonElement).click(); });
  const cell = el.querySelectorAll('table.cloth tbody tr:nth-child(2) td')[1] as HTMLElement; // Tuesday (nothing linked)
  await act(async () => { (cell.querySelector('.cloth-link') as HTMLButtonElement).click(); });
  const box = [...document.querySelectorAll('input.outfit-search')].pop() as HTMLInputElement;
  expect(box).toBeTruthy();
  const names = () => [...([...document.querySelectorAll('.outfit-pick')].pop()?.querySelectorAll('button') || [])].map((b) => b.textContent);
  expect(names().length).toBe(3);
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, 'beard'); box.dispatchEvent(new Event('input', { bubbles: true })); });
  expect(names()).toEqual(['🧴Beard oil']); // a grooming item without a photo shows 🧴
});

it('👕 / 👖 / 👟 each day has its own 🔗 Top, 🔗 Bottom and 🔗 Footwear; what was linked before is the top', async () => {
  const { Clothing } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Clothing)); });
  await act(async () => { ([...el.querySelectorAll('[role=tab], .sub button')].find((b) => (b.textContent || '').trim() === '👕 Wear') as HTMLButtonElement).click(); });
  await act(async () => { ([...el.querySelectorAll('.wear-modes button')].find((b) => /Casual/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  const cell = el.querySelectorAll('table.cloth tbody tr:first-child td')[1] as HTMLElement; // Monday, 1st week
  expect([...cell.querySelectorAll('.cloth-link')].map((b) => b.textContent)).toEqual(['🔗 Top', '🔗 Bottom', '🔗 Footwear']);
  expect(cell.querySelectorAll('.cloth-part')[0].textContent).toContain('Blue shirt'); // linked before = topwear
  await act(async () => { (cell.querySelector('.cloth-link-b') as HTMLButtonElement).click(); });
  expect(document.body.textContent).toContain('👖 Bottomwear · Monday');
  const pop = [...document.querySelectorAll('.outfit-pick')].pop()!;
  await act(async () => { ([...pop.querySelectorAll('button')].find((b) => /Gym tee/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(S.clothLinks['Monday:w1#b']).toEqual(['2']);
  expect(S.clothLinks['Monday:w1']).toEqual(['1']); // the top is untouched
  await act(async () => { (cell.querySelector('.cloth-link-f') as HTMLButtonElement).click(); });
  expect(document.body.textContent).toContain('👟 Footwear · Monday');
});

it('🎨 Colour plan: 👟 footwear has its own colour, as top and bottom do', async () => {
  const { Clothing } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Clothing)); });
  await act(async () => { ([...el.querySelectorAll('[role=tab], .sub button')].find((b) => /Colour plan/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  const cell = el.querySelectorAll('table.cloth tbody tr:first-child td')[1] as HTMLElement;
  await act(async () => { (cell.querySelector('.cloth-foot') as HTMLElement).click(); });
  const inp = cell.querySelector('input[aria-label$="footwear colour"]') as HTMLInputElement;
  expect(inp).toBeTruthy();
  inp.value = 'Brown';
  await act(async () => { inp.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); });
  expect(S.clothingFoot.Monday.w1).toBe('Brown');
  expect(S.clothing.Monday.w1).toBe('Blue'); // the top is its own
});

it('🎒 Accessories comes after 👕 Wear: one simple list, the same every day', async () => {
  const { Clothing } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Clothing)); });
  const tabs = [...el.querySelectorAll('[role=tab], .sub button')].map((b) => (b.textContent || '').trim()).filter((t) => /Today|Wear|Accessories|Colour plan|Skin care|Hair care/.test(t) && !/wear$/.test(t));
  expect(tabs.slice(0, 4)).toEqual(['📅 Today', '👕 Wear', '🎒 Accessories', '🎨 Colour plan']);
  await act(async () => { ([...el.querySelectorAll('[role=tab], .sub button')].find((b) => (b.textContent || '').trim() === '🎒 Accessories') as HTMLButtonElement).click(); });
  expect(el.querySelector('table.cloth')).toBeNull(); // no day-by-day table
  expect(el.querySelector('.wear-modes')).toBeNull();
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Link accessories/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(document.body.textContent).toContain('🎒 Accessories · every day');
  const pop = [...document.querySelectorAll('.outfit-pick')].pop()!;
  await act(async () => { ([...pop.querySelectorAll('button')].find((b) => /Beard oil/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(S.clothLinks.accessories).toEqual(['3']);
});

it('× unlinks one item from a cell; ⚙️ Settings turns kinds of wear off (at least one stays)', async () => {
  S.clothLinks = { 'Monday:w1': ['1', '2'] }; S.prof = {};
  const { Clothing } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Clothing)); });
  const tab = async (t: string) => { await act(async () => { ([...el.querySelectorAll('[role=tab], .sub button')].find((b) => (b.textContent || '').trim() === t) as HTMLButtonElement).click(); }); };
  await tab('👕 Wear');
  await act(async () => { ([...el.querySelectorAll('.wear-modes button')].find((b) => /Casual/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  const cell = el.querySelectorAll('table.cloth tbody tr:first-child td')[1] as HTMLElement;
  await act(async () => { (cell.querySelector('[aria-label="Unlink Gym tee"]') as HTMLButtonElement).click(); });
  expect(S.clothLinks['Monday:w1']).toEqual(['1']);
  await tab('⚙️ Settings');
  const box = (l: string) => ([...el.querySelectorAll('label.mini-tick')].find((x) => (x.textContent || '').includes(l))!.querySelector('input') as HTMLInputElement);
  await act(async () => { box('Sleepwear').click(); });
  expect(S.prof.wearOff).toEqual(['sleep']);
  await act(async () => { root.render(h(Clothing, { key: 'x' } as any)); });
  await tab('👕 Wear');
  expect([...el.querySelectorAll('.wear-modes button')].map((b) => b.textContent)).not.toContain('😴 Sleepwear');
  // turning every one off isn't allowed
  S.prof.wearOff = ['', 'formal', 'work', 'festival', 'workout'].map((k) => k || 'casual').concat('sleep');
  const { wearOn } = await import('@/components/pages/lists');
  expect(wearOn(S)).toHaveLength(1);
});
