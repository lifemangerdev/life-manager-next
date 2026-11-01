// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { pcat: [{ id: 1, name: 'Home' }], sch: [{ id: 9, title: 'Floor cleaning', isHab: true }], hab: [{ id: 1, name: 'Floor cleaning', cat: 'Home', rec: 'Daily', todSet: ['🌅 Morning', '🌇 Evening'], log: { '2026-10-31': true }, isSch: true, sch: 9, isBud: true, cost: 50 }] };
const add = vi.fn(), patch = vi.fn();
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add, del() {}, patch, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('copies a habit with its settings but not its history or links', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Habits } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Habits)); });
  const click = async (re: RegExp) => { await act(async () => { ([...el.querySelectorAll('button')].find((b) => re.test(b.textContent || '')) as HTMLElement).click(); }); };
  await click(/Manage habits/);
  await click(/^⧉$/);
  await click(/⧉ Duplicate/);
  await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
  const copy = add.mock.calls.find(([k]) => k === 'hab')![1];
  expect(copy).toMatchObject({ name: 'Floor cleaning (copy)', cat: 'Home', todSet: ['🌅 Morning', '🌇 Evening'], log: {}, isSch: false, sch: null, isBud: false });
  expect(copy.id).not.toBe(1);
  expect(add.mock.calls.filter(([k]) => k === 'sch' || k === 'bud')).toEqual([]);
  expect(patch.mock.calls.filter(([k]) => k === 'sch' || k === 'bud')).toEqual([]);
});
