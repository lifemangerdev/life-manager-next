// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const g = 'Diet › Grocery';
const data: Record<string, any[]> = {
  bud: [
    { id: 1, name: 'Paneer', cat: g, nPer: 100, nPro: 18, nCarb: 1.2, nFat: 21 },
    { id: 2, name: 'Oats', curBrand: ['Quaker'], cat: g, nPer: 100, nPro: 13, nCarb: 66, nFat: 7, nFib: 10 },
    { id: 3, name: 'Almonds', cat: g, nPer: 10, nPro: 2.1, nFat: 5 },
    { id: 4, name: 'Salt', cat: g },
  ],
  dish: [],
};
const patch = vi.fn((k: string, id: any, ch: any) => { Object.assign(data[k].find((x) => x.id === id), ch); });
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add: (k: string, r: any) => { (data[k] ||= []).push(r); }, del() {}, patch, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🧺 Ingredient list: 🔎 search and ↕️ sort by saved protein, carbs, fats, fiber (high to low) or A–Z', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  localStorage.setItem('tab', '');
  const { Diet } = await import('@/components/pages/health');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Diet)); });
  const tab = [...el.querySelectorAll('.sub button')].find((b) => /Ingredient list/.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { tab.click(); });
  const names = () => [...el.querySelectorAll('.diet-ingredient-heading > span:first-child')].map((x) => x.textContent);
  const sel = el.querySelector('select[aria-label="Sort ingredients"]') as HTMLSelectElement;
  const sort = async (v: string) => { await act(async () => { sel.value = v; sel.dispatchEvent(new Event('change', { bubbles: true })); }); };
  await sort('nPro'); expect(names()).toEqual(['Paneer', 'Oats', 'Almonds', 'Salt']); // 18 g, 13 g, 2.1 g as saved
  await sort('nCarb'); expect(names()[0]).toBe('Oats');
  await sort('nFat'); expect(names()[0]).toBe('Paneer'); // 21 g as saved
  await sort('nFib'); expect(names()[0]).toBe('Oats');
  await sort('az'); expect(names()).toEqual(['Almonds', 'Oats', 'Paneer', 'Salt']);
  const q = el.querySelector('input[aria-label="Search ingredients"]') as HTMLInputElement;
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(q, 'pan'); q.dispatchEvent(new Event('input', { bubbles: true })); });
  expect(names()).toEqual(['Paneer']);
  // 📄 Templates, and an ingredient's 📝 Notes start from the default one
  await act(async () => { ([...el.querySelectorAll('[role=tab]')].find((b) => /Templates/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(el.textContent).toContain('Ingredient templates');
  expect(el.textContent).toContain('BENEFITS');
  await act(async () => { ([...el.querySelectorAll('[role=tab]')].find((b) => /🧺 Ingredients/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  await act(async () => { (el.querySelector('button.diet-ingredient') as HTMLButtonElement).click(); });
  expect(document.body.textContent).toContain('📝 Notes');
  // the page opens read-only: ✏️ Edit to change the notes
  await act(async () => { ([...document.querySelectorAll('button')].find((b) => b.textContent === '✏️ Edit') as HTMLButtonElement).click(); });
  expect(document.querySelector('.ingr-notes .ed')!.innerHTML).toContain('SIDE EFFECTS');
  await act(async () => { ([...document.querySelectorAll('.ingr-notes button')].find((b) => /Save notes/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  expect(data.bud[0].ingHtml).toContain('BENEFITS');
});

it('✅ Tried? shows only with Info on', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  const { Diet } = await import('@/components/pages/health');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Diet)); });
  const tab = [...el.querySelectorAll('.sub button')].find((b) => /Ingredient list/.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { tab.click(); });
  expect(el.querySelectorAll('.diet-ingredient-tried').length).toBe(4);
  await act(async () => { (el.querySelector('[aria-label="Ingredient nutrition info"]') as HTMLButtonElement).click(); });
  expect(el.querySelectorAll('.diet-ingredient-tried').length).toBe(0);
  el.remove();
});

it('📏 the cards have no Edit base unit (it is changed on the ingredient page)', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  const { Diet } = await import('@/components/pages/health');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Diet)); });
  const tab = [...el.querySelectorAll('.sub button')].find((b) => /Ingredient list/.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { tab.click(); });
  expect(el.querySelector('[aria-label^="Edit base unit"]')).toBeNull();
  expect(el.textContent).not.toContain('Edit base unit');
  el.remove();
});

it('📦 each card shows its stock, and a tap asks how many you have', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  Object.assign(data.bud.find((b) => b.name === 'Oats')!, { qty: '2', have: 2, stock: true });
  const { Diet } = await import('@/components/pages/health');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Diet)); });
  const tab = [...el.querySelectorAll('.sub button')].find((b) => /Ingredient list/.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { tab.click(); });
  const stock = (n: string) => el.querySelector(`[aria-label^="Stock of ${n}:"]`) as HTMLButtonElement;
  expect(stock('Oats').textContent).toBe('🟢 In stock · 2 / 2');
  expect(stock('Salt').textContent).toBe('🔴 Out of stock · 0 / 1');
  window.prompt = () => '1';
  await act(async () => { stock('Salt').click(); });
  expect(data.bud.find((b) => b.name === 'Salt')).toMatchObject({ have: 1, stock: true });
  // shown with Info off too
  await act(async () => { (el.querySelector('[aria-label="Ingredient nutrition info"]') as HTMLButtonElement).click(); });
  expect(stock('Oats')).not.toBeNull();
  el.remove();
});

it('⬇️ Export: the ingredients shown as rows (Excel / CSV / Google Sheets), and the cards with photos for PDF / PNG', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  const xl = await import('@/lib/export');
  const sheets: any[] = [];
  vi.spyOn(xl, 'toCSV').mockImplementation((s: any) => { sheets.push(s); });
  const { Diet } = await import('@/components/pages/health');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Diet)); });
  const tab = [...el.querySelectorAll('.sub button')].find((b) => /Ingredient list/.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { tab.click(); });
  const menu = el.querySelector('details.xport')!;
  expect([...menu.querySelectorAll('button')].map((b) => b.textContent)).toEqual(expect.arrayContaining(['📗 Excel (.xlsx)', '📕 PDF', '🖼️ PNG image', '📊 Google Sheets']));
  await act(async () => { ([...menu.querySelectorAll('button')].find((b) => b.textContent === '📄 CSV') as HTMLButtonElement).click(); await new Promise((r) => setTimeout(r, 60)); });
  expect(sheets[0].head.slice(0, 7)).toEqual(['Name', 'Current brand', 'Category', 'Base unit', 'Nutrition per', 'Calories (kcal)', 'Protein (g)']);
  expect(sheets[0].rows.find((r: any[]) => r[0] === 'Oats')).toEqual(expect.arrayContaining(['Oats', 'Quaker', 'Diet › Grocery', 100, 13, 66]));
  const { printableCopy } = await import('@/lib/print');
  const copy = printableCopy(el.querySelector('.diet-ingredients') as HTMLElement);
  expect(copy.querySelectorAll('.diet-ingredient').length).toBe(4);
  expect(copy.textContent).toContain('In stock');
  el.remove();
});

it('🏷️ each card shows the brand it is bought in now (Current version brands)', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  const { Diet } = await import('@/components/pages/health');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Diet)); });
  const tab = [...el.querySelectorAll('.sub button')].find((b) => /Ingredient list/.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { tab.click(); });
  const card = (n: string) => [...el.querySelectorAll('.diet-ingredient-entry')].find((c) => c.querySelector('.diet-ingredient-heading')?.textContent?.startsWith(n))!;
  expect(card('Oats').querySelector('.diet-ingredient-brand')?.textContent).toContain('Quaker');
  expect(card('Salt').querySelector('.diet-ingredient-brand')).toBeNull();
  el.remove();
});

it('▦ ☰ ¶ Gallery, Table or List (remembered), each with its stock, brand and a way to open it', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  const { Diet } = await import('@/components/pages/health');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Diet)); });
  const tab = [...el.querySelectorAll('.sub button')].find((b) => /Ingredient list/.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { tab.click(); });
  const view = (l: string) => [...el.querySelectorAll('[aria-label="View"] button')].find((b) => b.textContent?.includes(l)) as HTMLButtonElement;
  expect(el.querySelectorAll('.diet-ingredient-entry').length).toBe(4); // ▦ Gallery first
  await act(async () => { view('Table').click(); });
  const rows = [...el.querySelectorAll('.diet-ingredient-table tbody tr')];
  expect(rows.length).toBe(4);
  expect(el.querySelector('.diet-ingredient-table thead')!.textContent).toContain('Protein (g)');
  expect(rows.find((r) => r.textContent?.includes('Oats'))!.textContent).toContain('Quaker');
  expect(localStorage.getItem('lifemgr-ingr-view')).toBe('table');
  await act(async () => { view('List').click(); });
  const lines = [...el.querySelectorAll('.diet-ingredient-lines .line')];
  expect(lines.length).toBe(4);
  expect(lines[0].querySelector('[aria-label^="Stock of"]')).not.toBeNull();
  await act(async () => { (lines[0].querySelector('.diet-ingredient-open') as HTMLButtonElement).click(); });
  expect(document.body.textContent).toContain('📝 Notes');
  el.remove();
});
