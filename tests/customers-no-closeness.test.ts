// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { biz: [{ id: 7, name: 'Owala Kitchen', status: 'Active' }], ven: [], con: [{ id: 12, name: 'Ms Customer', side: 'Professional', biz: ['7'], bizRel: ['Customer'], close: 'Close' }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
let scope = 'work';
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => scope }));

it('🛒 Customers › 👤 Contacts table: no 💞 Closeness column in Work mode', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { CustomersView } = await import('@/components/WorkPage');
  const heads = async () => {
    const el = document.createElement('div'); document.body.append(el);
    await act(async () => { createRoot(el).render(h(CustomersView, { bizKey: '7' })); });
    await act(async () => { ([...el.querySelectorAll('[aria-label="Customer kind"] [role=tab]')][1] as HTMLButtonElement).click(); });
    const tb = [...el.querySelectorAll('button')].find((b) => /Table/.test(b.textContent || '') && !b.closest('table')) as HTMLButtonElement | undefined;
    if (tb) await act(async () => { tb.click(); });
    const tbl = el.querySelector('table');
    return tbl ? [...tbl.querySelectorAll('th')].map((t) => t.textContent || '').join('|') : null;
  };
  const work = await heads();
  scope = 'all';
  const all = await heads();
  expect(work).not.toContain('Closeness');
  expect(all).toContain('Closeness');
});
