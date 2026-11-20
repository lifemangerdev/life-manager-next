// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const S: any = { prof: { schedOn: 'owl', remSchi: 'off' } };
const store: any = { S, list: () => [], add() {}, del() {}, patch() {}, setKey: (k: string, v: any) => { S[k] = v; }, replaceAll() {}, vault: 'off', logout: async () => {} };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🔔 the 📅 Today’s schedule switch turns on (night owl on too)', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Settings } = await import('@/components/pages/settings');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Settings)); });
  const sw = () => [...el.querySelectorAll('input[role=switch]')].find((i) => /^📅 Today’s schedule/.test((i.closest('label')?.textContent || '').trim())) as HTMLInputElement;
  expect(sw()).toBeTruthy();
  expect(sw().checked).toBe(false);
  await act(async () => { sw().click(); });
  expect(S.prof.remSchi).toBe('on');
  await act(async () => { root.render(h(Settings, { key: 2 } as any)); });
  expect(sw().checked).toBe(true);
});
