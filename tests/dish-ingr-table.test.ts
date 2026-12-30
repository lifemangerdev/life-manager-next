// @vitest-environment jsdom
import { createElement as h, act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const buds: any[] = [
  { id: 1, name: 'Rice', cat: 'Diet › Grocery', cur: 120, baseQty: 1000, baseUnit: 'g', nPer: 100, nCal: 130 },
  { id: 2, name: 'Milk', cat: 'Diet › Grocery', cur: 60, baseQty: 1000, baseUnit: 'ml' },
];
const dishes: any[] = [{ id: 9, name: 'Kheer', ingr: ['bud:1@200'], cal: 260 }];
const patchMock = vi.fn();
let listeners: (() => void)[] = [];
const notify = () => listeners.forEach((fn) => fn());

const storeBase = {
  S: { prof: {}, me: {} },
  list: (k: string) => (k === 'bud' ? buds : k === 'dish' ? dishes : []),
  add(k: string, row: any) {
    if (k === 'dish') dishes.push(row);
    notify();
  },
  patch(k: string, id: any, p: any) {
    patchMock(k, id, p);
    if (k === 'bud') { const b = buds.find((x) => x.id === id); if (b) Object.assign(b, p); }
    notify();
  },
  del() {}, setKey() {}, replaceAll() {}, vault: 'off', readOnly: false,
};
vi.mock('@/lib/store', async (o) => ({
  ...(await o<any>()),
  useStore: () => {
    const [, setTick] = useState(0);
    useState(() => { const fn = () => setTick((n) => n + 1); listeners.push(fn); return fn; });
    return storeBase;
  },
}));

it('🧺 Edit dish → Ingredients (optional) shows a Name / Value / Base unit table synced with Budget', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  const { Dishes } = await import('@/components/pages/health');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => { root.render(h(Dishes)); });
    await act(async () => {
      ([...host.querySelectorAll('button[title="Edit"]')].find(Boolean) as HTMLElement).click();
    });

    const field = document.querySelector('[data-f="ingr"]') as HTMLElement;
    expect(field).toBeTruthy();
    expect(field.textContent).toContain('Ingredients');
    expect(field.textContent).toContain('(optional)');

    const table = field.querySelector('table.links-amt-table') as HTMLTableElement;
    expect(table).toBeTruthy();
    const heads = [...table.querySelectorAll('thead th')].map((th) => th.textContent?.trim()).slice(0, 3);
    expect(heads).toEqual(['Name', 'Value', 'Base unit']);

    // row 1: Rice | 200 | g
    let rows = [...table.querySelectorAll('tbody tr')];
    expect(rows).toHaveLength(1);
    expect(rows[0].querySelector('.links-amt-nm')?.textContent).toBe('Rice');
    const valIn = rows[0].querySelector('input.link-amt') as HTMLInputElement;
    expect(valIn.value).toBe('200');
    expect(valIn.getAttribute('aria-label')).toBe('How much Rice (g)');
    const unitSel = rows[0].querySelector('select.links-unit-sel') as HTMLSelectElement;
    expect(unitSel.value).toBe('g');

    // Value edits keep the link + amount format
    const setVal = (el: HTMLInputElement | HTMLSelectElement, v: string) => {
      const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, v);
      el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
    };
    await act(async () => { setVal(valIn, '250'); });
    expect([...field.querySelectorAll('input[type="hidden"][name="ingr"]')].map((i) => (i as HTMLInputElement).value)).toEqual(['bud:1@250']);

    // Base unit comes from Budget, and changing it here patches Budget (two-way sync)
    await act(async () => { setVal(unitSel, 'kg'); });
    expect(patchMock).toHaveBeenCalledWith('bud', 1, expect.objectContaining({ baseUnit: 'kg' }));
    rows = [...table.querySelectorAll('tbody tr')];
    expect((rows[0].querySelector('select.links-unit-sel') as HTMLSelectElement).value).toBe('kg');
    expect((rows[0].querySelector('input.link-amt') as HTMLInputElement).getAttribute('aria-label')).toBe('How much Rice (kg)');

    // change in Budget from elsewhere → reflected live here too
    await act(async () => {
      buds[0].baseUnit = 'g';
      notify();
    });
    expect((rows[0].querySelector('select.links-unit-sel') as HTMLSelectElement).value).toBe('g');

    // Add another ingredient via the search box → a new table row
    const search = field.querySelector('.links-amt-add > input') as HTMLInputElement;
    await act(async () => {
      search.focus();
      setVal(search, 'Milk');
    });
    const opt = [...document.querySelectorAll('[data-f="ingr"] [role="option"]')].find((b) => b.textContent?.includes('Milk')) as HTMLButtonElement;
    expect(opt).toBeTruthy();
    await act(async () => { opt.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); });
    rows = [...table.querySelectorAll('tbody tr')];
    expect(rows).toHaveLength(2);
    expect(rows[1].querySelector('.links-amt-nm')?.textContent).toBe('Milk');
    expect((rows[1].querySelector('select.links-unit-sel') as HTMLSelectElement).value).toBe('ml');

    // Remove button removes the row
    await act(async () => {
      (rows[1].querySelector('button[aria-label="Remove Milk"]') as HTMLButtonElement).click();
    });
    expect(table.querySelectorAll('tbody tr')).toHaveLength(1);
    expect([...field.querySelectorAll('input[type="hidden"][name="ingr"]')].map((i) => (i as HTMLInputElement).value)).toEqual(['bud:1@250']);
  } finally {
    await act(async () => { root.unmount(); });
    host.remove();
  }
});
