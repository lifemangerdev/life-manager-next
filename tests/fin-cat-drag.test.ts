// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { fcat: [{ id: 1, name: 'Diet', subs: [] }, { id: 2, name: 'Travel', subs: [] }, { id: 3, name: 'Home', subs: [] }] };
const patches: any[] = [];
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch: (k: string, id: any, ch: any) => patches.push([k, id, ch]), setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('⠿ personal finance categories can be dragged into a new order (Indented view too)', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-fcat', 'own');
  const { Categories } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Categories)); });
  const rows = [...el.querySelectorAll('.ct-main')] as HTMLElement[];
  const handle = rows[2].querySelector('.draghd') as HTMLElement;
  const dt = { effectAllowed: '', setData() {}, getData: () => '' };
  const ev = (type: string) => { const e = new Event(type, { bubbles: true, cancelable: true }) as any; e.dataTransfer = dt; return e; };
  await act(async () => { handle.dispatchEvent(ev('dragstart')); });
  await act(async () => { rows[0].dispatchEvent(ev('dragover')); rows[0].dispatchEvent(ev('drop')); });
  // Home moved above Diet
  expect(patches.filter(([k]) => k === 'fcat').map(([, id, ch]) => [id, ch.ord])).toEqual([[3, 0], [1, 1], [2, 2]]);
});
