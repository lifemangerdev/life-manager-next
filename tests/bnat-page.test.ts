// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  bnat: [{ id: 1, name: 'Retailer', icon: '🏪' }],
  ven: [
    { id: 11, name: 'Fresh Mart', bnature: 'Retailer', share: 'Work' },
    { id: 12, name: 'Big Bazaar', bnature: 'retailer', share: 'Work', lstat: 'Interested lead › Warm lead' },
    { id: 13, name: 'D Mart', bnature: 'Retailer', share: 'Work', lstat: 'Customer' },
    { id: 14, name: 'Acme Foods', bnature: 'Manufacturer', share: 'Work' },
  ],
};
const store: any = { S: { prof: {}, me: {}, bnatSeen: ['retailer', 'manufacturer', 'wholesaler / distributor', 'service provider', 'trader', 'e-commerce', 'real estate developer', 'consultant / agency', 'freelancer', 'government', 'non-profit', 'other'] }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🏭 a business nature opens as a page: its vendors, leads and customers', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-viewreset-bnat', 'gallery-1');
  localStorage.setItem('lifemgr-view-bnat', 'table');
  const { BusinessNatures } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(BusinessNatures)); });
  const cell = [...el.querySelectorAll('td')].find((t) => /Retailer/.test(t.textContent || '')) as HTMLElement;
  await act(async () => { (cell.querySelector('.name-open') as HTMLButtonElement).click(); });
  const tabs = () => [...document.querySelectorAll('[aria-label="Industry"] [role=tab]')];
  expect(tabs().map((b) => b.textContent)).toEqual(['🏪 Vendors (1)', '🎯 Leads (1)', '🛒 Customers (1)']);
  const page = () => document.body.textContent || '';
  expect(page()).toContain('Fresh Mart'); expect(page()).not.toContain('Acme Foods');
  await act(async () => { (tabs()[1] as HTMLButtonElement).click(); });
  expect(page()).toContain('Big Bazaar');
  await act(async () => { (tabs()[2] as HTMLButtonElement).click(); });
  expect(page()).toContain('D Mart');
});
