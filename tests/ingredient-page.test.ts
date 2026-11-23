// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  bud: [{ id: 1, name: 'Paneer', cat: 'Diet › Grocery', baseUnit: 'g', nPer: 100, nCal: 265, nPro: 18 }],
  dish: [{ id: 10, name: 'Paneer tikka', ingr: ['bud:1@200'] }, { id: 11, name: 'Dal', ingr: [] }],
};
const patch = vi.fn((k: string, id: any, ch: any) => { Object.assign(data[k].find((x) => x.id === id), ch); });
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🧺 an ingredient’s page: its macro profile (changed here) and the dishes made with it', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { IngredientPage } = await import('@/components/IngredientPage');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  const draw = async () => { await act(async () => { root.render(h(IngredientPage, { id: 1, onClose() {}, key: Math.random() })); }); };
  await draw();
  const t = () => document.body.textContent || '';
  expect(t()).toContain('Macro profile');
  expect(t()).toContain('Paneer tikka');
  expect(t()).toContain('🔥 530'); // 200 g × 265 kcal / 100 g
  const pro = [...document.querySelectorAll('input')].find((i) => i.getAttribute('aria-label') === '💪 Protein') as HTMLInputElement;
  pro.value = '20';
  await act(async () => { pro.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); });
  expect(data.bud[0].nPro).toBe('20');
  const amt = document.querySelector('input[aria-label="Amount of Paneer in Paneer tikka"]') as HTMLInputElement;
  amt.value = '150';
  await act(async () => { amt.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); });
  expect(data.dish[0].ingr).toEqual(['bud:1@150']);
  const sel = document.querySelector('select[aria-label="Add it to a dish"]') as HTMLSelectElement;
  await act(async () => { sel.value = '11'; sel.dispatchEvent(new Event('change', { bubbles: true })); });
  expect(data.dish[1].ingr).toEqual(['bud:1']);
  await draw();
  await act(async () => { (document.querySelector('[aria-label="Take Paneer out of Dal"]') as HTMLButtonElement).click(); });
  expect(data.dish[1].ingr).toEqual([]);
});
