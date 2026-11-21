// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const row = { id: 1, title: 'Wake up', from: '10:00', to: '10:15', share: 'Personal' };
const rows: Record<string, any[]> = { schi: [row], scho: [{ ...row, id: 2 }], sch: [], hab: [], tt: [] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'all' }));

const show = async (k: string) => {
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Crud, { k, editable: true })); });
  const out = { list: !!el.querySelector('.lines'), table: !!el.querySelector('table') };
  await act(async () => root.unmount());
  el.remove();
  return out;
};

it('🦉 night owl’s 📋 Activities opens as the early-morning one does (List view)', async () => {
  localStorage.clear();
  const early = await show('schi'), owl = await show('scho');
  expect(early.list).toBe(true);
  expect(owl).toEqual(early);
});

it('🦉 night owl follows the view picked for early morning', async () => {
  localStorage.clear();
  localStorage.setItem('lifemgr-view-schi', 'table');
  expect((await show('scho')).table).toBe(true);
});
