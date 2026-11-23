// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => (k === 'feat' ? [{ id: 1, title: 'Dark mode', status: 'Planned' }] : []), add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('✨ Features open as a gallery (a table picked before is forgotten once; a view picked after stays)', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  localStorage.setItem('lifemgr-view-feat', 'table');
  const { Crud } = await import('@/components/Crud');
  const draw = async () => { const el = document.createElement('div'); document.body.append(el); await act(async () => { createRoot(el).render(h(Crud as any, { k: 'feat', empty: '' })); }); return el; };
  let el = await draw();
  expect(el.querySelector('table')).toBeNull();
  expect(el.querySelector('.cph, .gal, .cards, [class*=gallery]')).toBeTruthy();
  expect(localStorage.getItem('lifemgr-view-feat')).toBeNull();
  localStorage.setItem('lifemgr-view-feat', 'table');
  el = await draw();
  expect(el.querySelector('table')).toBeTruthy();
});
