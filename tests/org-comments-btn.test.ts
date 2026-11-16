// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { ven: [{ id: 9, name: 'Fresh Mart', comments: [{ id: 'c1', at: '2026-11-01T10:00:00Z', text: 'Delivers on Sundays' }] }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('💬 each organization has a Comments button that opens its page at the comments', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  (Element.prototype as any).scrollIntoView = () => {};
  localStorage.setItem('lifemgr-view-ven', 'table');
  const { VendorDirectory } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(VendorDirectory)); });
  const btn = [...el.querySelectorAll('button')].find((b) => b.textContent === '💬 1') as HTMLButtonElement;
  expect(btn).toBeTruthy();
  await act(async () => { btn.click(); });
  expect(document.querySelector('.con-comments')?.textContent).toContain('Delivers on Sundays');
});
