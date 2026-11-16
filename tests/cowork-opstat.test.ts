// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const store: any = { S: { prof: {}, me: {} }, list: () => [], add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🟢 a co-working space asks its operational status, in Main, after the brand', async () => {
  const { flatOptions, Crud } = await import('@/components/Crud');
  const f = C.cowork.f.find((x) => x.n === 'opStat')!;
  expect(flatOptions(f.o!).map((o) => o.v)).toEqual(['Operational', 'Operational › Seats available', 'Operational › Center filled', 'Temporarily closed', 'Permanently closed']);
  expect(C.cowork.sections![0][1].slice(0, 3)).toEqual(['name', 'brand', 'opStat']);
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Crud, { k: 'cowork' })); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Add/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  const sel = document.querySelector('select[name="opStat"]') as HTMLSelectElement;
  expect([...sel.options].map((o) => o.value)).toEqual(expect.arrayContaining(['Operational', 'Operational › Center filled', 'Permanently closed']));
});
