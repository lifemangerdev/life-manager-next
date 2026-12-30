// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { sk: [{ id: 1, title: 'JS', status: 'Learning' }], tt: [], word: [], con: [], sktpl: [] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/util', async (o) => ({ ...(await o<any>()), today: () => '2026-11-07' }));
it('skill star gallery', async () => {
  localStorage.setItem('lifemgr-view-sk', 'gallery');
  const { Skills } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Skills)); });
  const stars = [...el.querySelectorAll('.role-star')];
  console.log('STARS', stars.length, stars.map(s=>s.textContent));
  // try click gallery toggle
  const gbtn = [...el.querySelectorAll('button')].find(b=>/Gallery/.test(b.textContent||''));
  console.log('GBTN', gbtn?.textContent);
});
