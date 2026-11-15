// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { plc: [{ id: 1, title: 'Home' }, { id: 2, title: 'Gym' }, { id: 3, title: 'Office' }], todo: [] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add: vi.fn(), del() {}, patch: vi.fn(), setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('📍 Place can be searched, and offers creating one when the name typed isn’t a place yet', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Crud, { k: 'todo' })); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /^＋/.test(b.textContent || '')) as HTMLElement).click(); });
  const hidden = el.querySelector('input[type=hidden][name="plc"]') as HTMLInputElement;
  expect(hidden).toBeTruthy();
  const box = hidden.parentElement!.querySelector('.spick input') as HTMLInputElement;
  const setIn = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  await act(async () => { box.focus(); box.dispatchEvent(new FocusEvent('focus')); setIn.call(box, 'gy'); box.dispatchEvent(new Event('input', { bubbles: true })); });
  const shown = [...hidden.parentElement!.querySelectorAll('.sug-list li')].map((li) => li.textContent);
  expect(shown.some((t) => t?.includes('Gym'))).toBe(true);
  expect(shown.some((t) => t?.includes('Office'))).toBe(false);
  // ＋ Create shows in the list for a name that isn't a place yet (after the places that match)
  expect(shown.at(-1)).toContain('Create “gy”');
  await act(async () => { setIn.call(box, 'Yoga studio'); box.dispatchEvent(new Event('input', { bubbles: true })); });
  expect([...hidden.parentElement!.querySelectorAll('.sug-list li')].some((li) => li.textContent?.includes('Create “Yoga studio” as a new place'))).toBe(true);
  await act(async () => { root.unmount(); });
});
