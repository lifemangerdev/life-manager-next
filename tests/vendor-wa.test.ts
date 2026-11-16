// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { ven: [{ id: 1, name: 'Fresh Mart', phone: '98765 43210', phone2: '+44 20 7946 0958' }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('💬 each vendor number gets a WhatsApp and a call button', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-ven', 'table');
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Crud, { k: 'ven' })); });
  const wa = [...el.querySelectorAll('a[href^="https://wa.me/"]')].map((a) => a.getAttribute('href'));
  expect(wa).toEqual(expect.arrayContaining(['https://wa.me/919876543210', 'https://wa.me/442079460958']));
  expect(el.querySelector('a[href="tel:+919876543210"]')).toBeTruthy();
});
