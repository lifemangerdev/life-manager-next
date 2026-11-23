// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { bud: [{ id: 1, name: 'Cornstarch spoon', share: 'Personal', cat: 'Kitchen', cur: 1.65, buyQty: 100, buyUnit: 'pack' }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🧾 Budget gallery cards show the Purchase price (purchase unit value × current price)', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-bud', 'gallery');
  const { Budget } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Budget)); });
  const card = [...el.querySelectorAll('dt')].find((d) => /Purchase price/.test(d.textContent || ''))?.parentElement;
  expect(card?.textContent).toContain('₹165');
  expect(card?.textContent).toContain('100 × ₹1.65 a pack');
});
