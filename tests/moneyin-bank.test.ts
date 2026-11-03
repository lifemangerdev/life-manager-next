// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  bank: [{ id: 1, bank: 'HDFC', acc: '12345678' }, { id: 2, bank: 'SBI' }],
  con: [{ id: 9, name: 'Asha' }],
  inc: [
    { id: 1, date: today(), amt: 5000, type: 'Earning', pay: 'UPI', bank: 1, share: 'Personal', con: 9 },
    { id: 2, date: today(), amt: 2000, type: 'Earning', pay: 'UPI', bank: 2, share: 'Personal' },
    { id: 3, date: today(), amt: 700, type: 'Friends', pay: 'Cash', share: 'Personal' },
    { id: 4, date: today(), amt: 300, type: 'Friends', pay: 'UPI', share: 'Personal' },
  ],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('money in analytics splits by the account it went into', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Income } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Income)); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Analytics/.test(b.textContent || '')) as HTMLElement).click(); });
  const card = [...el.querySelectorAll('.card')].find((c) => /By bank account/.test(c.textContent || ''))!;
  const text = card.textContent!;
  expect(text).toContain('HDFC ••5678');
  expect(text).toContain('SBI');
  expect(text).toContain('💵 Cash');
  expect(text).toContain('No account set');
  expect(text).toContain('₹5,000');
  const titles = [...el.querySelectorAll('.card h3, .card h4, .card b')].map((x) => x.textContent || '');
  expect(titles.some((t) => /From parents/.test(t))).toBe(false);
  expect(el.textContent).not.toContain('From parents');
  for (const t of ['🧩 By type', '🏦 By bank account', '👤 By received from']) expect(el.textContent).toContain(t);
  const from = [...el.querySelectorAll('.card')].find((c) => /By received from/.test(c.textContent || ''))!.textContent!;
  expect(from).toContain('Asha');
  expect(from).toContain('No one set');
  await act(async () => { root.unmount(); });
});
