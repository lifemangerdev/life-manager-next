// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  ven: [{ id: 7, name: 'Acme Supplies' }],
  con: [
    { id: 1, name: 'Ravi', org: ['ven:7'], desig: ['Sales manager'], cc: '+91', phone: '98765 43210', email: 'ravi@acme.in' },
    { id: 2, name: 'Asha', org: ['ven:8'] },
    { id: 3, name: 'Old contact', org: ['ven:7'], arch: true },
  ],
  exp: [{ id: 1, merch: 'Acme Supplies', amt: 500, date: '2026-11-01', desc: 'Paper' }], inc: [], debt: [],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'all' }));

it('👥 a vendor’s (or organization’s) page lists the contacts related to it, beside its ledger', async () => {
  const { Ledger } = await import('@/components/pages/people');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Ledger, { contact: { id: 7, name: 'Acme Supplies' }, vendor: true, onClose() {} })); });
  const t = el.textContent || '';
  expect(t).toContain('Paper');
  expect(t).toContain('Contacts related to it (1)');
  expect(t).toContain('Ravi');
  expect(t).toContain('Sales manager');
  expect(el.querySelector('a[href="tel:+919876543210"]')).toBeTruthy();
  expect(t).not.toMatch(/Asha|Old contact/);
});
