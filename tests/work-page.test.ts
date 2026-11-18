// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  biz: [{ id: 7, name: 'Owala Kitchen', status: 'Active' }],
  ven: [
    { id: 1, name: 'Cafe Hub', share: 'Work', biz: ['7'], lstat: 'Interested lead › Hot lead' },
    { id: 2, name: 'Tea Point', share: 'Work', biz: ['7'], lstat: 'Interested lead › Cold lead' },
    { id: 3, name: 'Big Corp', share: 'Work', biz: ['7'], lstat: 'Customer' },
    { id: 4, name: 'Veg Supplier', share: 'Work', biz: ['7'] },
    { id: 5, name: 'Other Biz Vendor', share: 'Work', biz: ['8'] },
  ],
  con: [{ id: 10, name: 'Chef Raju', side: 'Professional', biz: ['7'], bizRel: ['Team'] }, { id: 11, name: 'Mr Lead', side: 'Professional', biz: ['7'], bizRel: ['Lead'] }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🏢 a business opens as a page: leads (hot / warm / cold), customers, vendors, team', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { WorkPage } = await import('@/components/WorkPage');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(WorkPage, { bizKey: '7', title: '🏢 Owala Kitchen', onClose() {} })); });
  const page = () => document.body.textContent || '';
  const click = async (re: RegExp, sel = '[role=tab]') => { await act(async () => { ([...document.querySelectorAll(sel)].find((b) => re.test(b.textContent || '')) as HTMLButtonElement).click(); }); };
  expect([...document.querySelectorAll('[aria-label="Business page"] [role=tab]')].map((b) => b.textContent)).toEqual(['🎯 Leads (3)', '🛒 Customers (1)', '🏪 Vendors (1)', '👥 Team (1)']);
  // 🏢 Organizations and 👤 Contacts, each its own tab
  expect(page()).toContain('Cafe Hub'); expect(page()).toContain('Tea Point'); expect(page()).not.toContain('Mr Lead');
  await click(/👤 Contacts \(1\)/);
  expect(page()).toContain('Mr Lead'); expect(page()).not.toContain('Cafe Hub');
  await click(/🏢 Organizations \(2\)/);
  await click(/🔥 Hot/);
  expect(page()).toContain('Cafe Hub'); expect(page()).not.toContain('Tea Point');
  await click(/🛒 Customers/);
  expect(page()).toContain('Big Corp'); expect(page()).not.toContain('Cafe Hub');
  await click(/🏪 Vendors/);
  expect(page()).toContain('Veg Supplier'); expect(page()).not.toContain('Other Biz Vendor');
  await click(/👥 Team/);
  expect(page()).toContain('Chef Raju');
});

it('👥 Relationships › 🎯 Leads and 🛒 Customers: their own pages (Work), All then each business / job', async () => {
  const { NAV } = await import('@/lib/config');
  const subs = NAV.find((n) => n.k === 'rel')!.subs;
  expect(subs.find((s) => s.k === 'leads')).toMatchObject({ t: 'Leads', scope: 'work' });
  expect(subs.find((s) => s.k === 'customers')).toMatchObject({ t: 'Customers', scope: 'work' });
  const { RelLeads, RelCustomers } = await import('@/components/WorkPage');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(RelLeads)); });
  expect([...el.querySelectorAll('.sub button')].map((b) => b.textContent)).toEqual(expect.arrayContaining(['🗂️ All', '🏢 Owala Kitchen']));
  expect(el.textContent).toContain('Cafe Hub');
  expect(el.textContent).not.toContain('Big Corp');
  await act(async () => { root.render(h(RelCustomers)); });
  expect(el.textContent).toContain('Big Corp');
});
