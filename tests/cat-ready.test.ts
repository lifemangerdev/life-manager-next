// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { fcat: [{ id: 1, name: 'Diet', ready: true, subs: [] }, { id: 2, name: 'Travel', subs: [] }] };
const patches: any[] = [];
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch: (k: string, id: any, ch: any) => patches.push([k, id, ch]), setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('✅ finance categories and areas have a Ready? (sorted) toggle: filterable, shown, and ticked right in the indented view', async () => {
  for (const k of ['fcat', 'bcat', 'pcat', 'wcat']) expect(C[k].f.find((f) => f.n === 'ready')).toMatchObject({ t: 'checkbox', filter: true });
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-fcat', 'own');
  const { Categories } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Categories)); });
  const travel = el.querySelector('button[aria-label="Travel: not ready"]') as HTMLButtonElement;
  expect(el.querySelector('button[aria-label="Diet: ready"]')).toBeTruthy();
  await act(async () => { travel.click(); });
  expect(patches.find(([k, id]) => k === 'fcat' && id === 2)?.[2].ready).toBe(true);
});
