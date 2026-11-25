// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { prob: [{ id: 1, title: 'Late-night scrolling', status: '🔴 Active', share: 'Personal' }] };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => ({ S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' }) }));

it('🧱 Problems opens as ▦ Gallery, also where Table was picked before (once); a view picked after that is kept', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  localStorage.setItem('lifemgr-view-prob', 'table');
  const { Problems } = await import('@/components/pages/lists');
  const show = async () => { const el = document.createElement('div'); document.body.append(el); await act(async () => { createRoot(el).render(h(Problems)); }); return el; };
  const on = (el: HTMLElement) => el.querySelector('[aria-label="View"] button[aria-pressed="true"]')?.textContent || '';
  const a = await show();
  expect(on(a)).toContain('Gallery');
  await act(async () => { ([...a.querySelectorAll('[aria-label="View"] button')].find((b) => b.textContent?.includes('Table')) as HTMLButtonElement).click(); });
  a.remove();
  expect(on(await show())).toContain('Table');
});
