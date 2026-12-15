// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { moneyFine, today } from '@/lib/util';
import { bankInterestEstimate } from '@/lib/bankflow';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const t = today();
const data: Record<string, any[]> = {
  bank: [{ id: 1, bank: 'HDFC Bank', atype: 'Savings', bal: 52340, interestRate: 3.5, share: 'Personal' }, { id: 2, bank: 'SBI', atype: 'Current', bal: -1200, share: 'Personal' }],
  inc: [{ id: 10, bank: '1', amt: 30000, date: t }],
  exp: [{ id: 11, bank: '1', amt: 4500, date: t }],
};
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('each bank card shows its balance big, with the account type and this month’s money in and out', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-bank', 'gallery');
  const { Banks } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Banks)); });
  const cards = [...el.querySelectorAll('.bank-bal')];
  expect(cards.length).toBe(2);
  const hdfc = cards.find((c) => c.textContent?.includes('52,340'))!;
  expect(hdfc.querySelector('.bank-bal-type')!.textContent).toBe('Savings');
  expect(hdfc.querySelector('.bank-interest')?.textContent).toContain(`3.5% per yearEst. ${moneyFine(1831.9)} yearly · ${moneyFine(152.66)} monthly`);
  expect(cards.find(card => card.classList.contains('neg'))?.querySelector('.bank-interest')).toBeNull();
  expect(hdfc.querySelector('.bank-bal-m .in')!.textContent).toContain('30,000');
  expect(hdfc.querySelector('.bank-bal-m .out')!.textContent).toContain('4,500');
  expect(cards.find((c) => c.textContent?.includes('1,200'))!.classList.contains('neg')).toBe(true);
  // the small Balance row isn't repeated in the card's details
  expect([...el.querySelectorAll('.kv dt')].some((d) => d.textContent?.includes('Balance'))).toBe(false);
});


it('estimates yearly and monthly interest at the entered rate and current balance', () => {
  const savings = bankInterestEstimate('24000', '3.5');
  expect(savings?.rate).toBe(3.5);
  expect(savings?.yearly).toBeCloseTo(840);
  expect(savings?.monthly).toBeCloseTo(70);
  expect(bankInterestEstimate(48000, 3.5)?.monthly).toBeCloseTo(140);
  expect(bankInterestEstimate(10000, 0)).toEqual({ rate: 0, yearly: 0, monthly: 0 });
  expect(bankInterestEstimate(-1200, 3.5)).toEqual({ rate: 3.5, yearly: 0, monthly: 0 });
  expect(bankInterestEstimate('', 3.5)).toBeNull();
  expect(bankInterestEstimate(10000, undefined)).toBeNull();
  expect(bankInterestEstimate(10000, -3)).toBeNull();
});
