// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  bank: [{ id: 1, share: 'Personal', bank: 'HDFC Bank', con: 5, atype: 'Savings', acc: '50100123456789', ifsc: 'hdfc0001234', branch: 'Sector 29, Gurugram', upi: 'asha@hdfcbank', card: '4111111111111111', cvv: '123', bal: 1000 }],
  con: [{ id: 5, name: 'Asha Rao' }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('📋 Banks: copy an account’s details in one tap (never the card or CVV)', async () => {
  const { bankDetailsText, Banks } = await import('@/components/pages/finance');
  const text = bankDetailsText(data.bank[0], 'Asha Rao');
  expect(text).toBe('Account holder: Asha Rao\nBank: HDFC Bank\nAccount number: 50100123456789\nIFSC: HDFC0001234\nBranch: Sector 29, Gurugram\nAccount type: Savings\nUPI ID: asha@hdfcbank');
  expect(text).not.toMatch(/4111|123$/);
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const wrote: string[] = [];
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t: string) => { wrote.push(t); } }, configurable: true });
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Banks)); });
  const btn = [...el.querySelectorAll('button')].find((b) => b.textContent === '📋 Copy details') as HTMLButtonElement;
  await act(async () => { btn.click(); });
  expect(wrote[0]).toBe(text);
  expect(btn.textContent).toBe('✓ Copied');
});
