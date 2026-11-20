// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const patches: any[] = [];
const rows: Record<string, any[]> = { bank: [{ id: 1, bank: 'HDFC', purpose: 'Salary account', bal: 1000, share: 'Personal' }, { id: 2, bank: 'Old SBI', arch: true, share: 'Personal' }] };
const store: any = { S: { prof: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch: (k: string, id: number, c: any) => patches.push([k, id, c]), setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🏦 Banks: gallery first, purpose highlighted, and accounts can be archived', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  const { Banks } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Banks)); });
  expect(el.querySelector('.cgrid')).toBeTruthy(); // ▦ gallery first
  expect(el.querySelector('.bank-purpose')?.textContent).toBe('🎯 Salary account');
  expect(el.textContent).not.toContain('Old SBI'); // archived: folded away
  expect(el.textContent).toContain('🗄️ Archived (1)');
  await act(async () => { (el.querySelector('button[aria-label="Archive HDFC"]') as HTMLButtonElement).click(); });
  expect(patches.at(-1)).toMatchObject(['bank', 1, { arch: true }]);
  // ✋ a card's ⠿ handle, dragged onto another card, puts it there (finger or mouse)
  rows.bank.push({ id: 3, bank: 'ICICI', share: 'Personal' });
  const root2 = createRoot(document.createElement('div'));
  const el2 = document.createElement('div'); document.body.append(el2);
  await act(async () => { createRoot(el2).render(h(Banks)); });
  const handle = el2.querySelector('.ghd[aria-label="Move ICICI"]') as HTMLElement;
  expect(handle).toBeTruthy();
  const target = el2.querySelector('[data-rid="1"]') as HTMLElement;
  (document as any).elementFromPoint = () => target;
  patches.length = 0;
  await act(async () => {
    handle.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1 } as any));
    handle.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1, clientX: 5, clientY: 5 } as any));
  });
  const ord = Object.fromEntries(patches.filter((p) => p[2].ord != null).map((p) => [p[1], p[2].ord]));
  expect(ord[3]).toBeLessThan(ord[1] ?? 99);
  root2.unmount();
});
