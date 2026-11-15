// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let scope = 'all';
const data: Record<string, any[]> = {
  biz: [{ id: 'b1', name: 'Kitchen Co', status: 'Active' }],
  wcat: [{ id: 1, name: 'Kitchen', icon: '🍳' }],
  bcat: [{ id: 1, name: 'Raw materials', icon: '🥕' }],
  fcat: [{ id: 1, name: 'Housing & Utilities', icon: '🏠' }],
  ven: [
    { id: 1, name: 'Metro', share: 'Work', biz: ['b1'], vstatus: 'Active', wcat: 'Kitchen', vcat: 'Raw materials' },
    { id: 2, name: 'Old Supplier', share: 'Work', biz: ['b1'], vstatus: 'Rejected' },
    { id: 3, name: 'Spare Supplier', share: 'Work', biz: ['b1'], vstatus: 'Backup' },
    { id: 4, name: 'New Shop', share: 'Work', biz: ['b1'], vcat: 'Housing & Utilities' },
  ],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => scope }));

it('🤝 a business’s vendors have status tabs: All, Active, Backup, Rejected, Unassigned', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-ven', 'table');
  const { VendorDirectory } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(VendorDirectory, { business: 'b1' })); });
  const tabs = [...el.querySelectorAll('[aria-label="Vendor status"] [role="tab"]')].map((t) => t.textContent);
  expect(tabs).toEqual(['🗂️ All (4)', '✅ Active (1)', '🛟 Backup (1)', '⛔ Rejected (1)', '❔ Unassigned (1)']);
  const rej = [...el.querySelectorAll('[role="tab"]')].find((t) => /Rejected/.test(t.textContent || '')) as HTMLButtonElement;
  await act(async () => { rej.click(); });
  const names = [...el.querySelectorAll('tbody tr')].map((x) => x.textContent).join();
  expect(names).toContain('Old Supplier');
  expect(names).not.toContain('Metro');
});

it('🧩 By area and 🏷️ By finance category (business ones only in a business’s tab: no personal 🏠 Housing & Utilities)', async () => {
  const { VendorDirectory } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  localStorage.setItem('lifemgr-view-ven', 'own1');
  await act(async () => { createRoot(el).render(h(VendorDirectory, { business: 'b1' })); });
  const views = [...el.querySelectorAll('[aria-label="View"] button')].map((b) => b.textContent);
  expect(views.join()).toContain('By area');
  expect(views.join()).toContain('By finance category');
  expect(views.join()).not.toMatch(/By category/);
  expect(el.textContent).toContain('Raw materials');
  expect(el.textContent).not.toContain('Housing & Utilities');
  expect(el.textContent).toContain('No business finance category');
});
