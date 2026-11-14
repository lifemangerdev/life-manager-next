// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  plc: [{ id: 1, title: 'Home office', status: 'Visited' }],
  sect: [{ id: 10, name: 'Sector 62', city: 'Noida' }, { id: 11, name: 'Koramangala', city: 'Bengaluru' }],
  bldg: [{ id: 20, name: 'Tower B', sect: '10' }, { id: 21, name: 'Galaxy Park', sect: '10' }, { id: 22, name: 'Forum Mall', sect: '11' }],
};
const patch = vi.fn();
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'all' }));

it('📋 Lists › Places has 🏘️ Sector / Locality and 🏢 Office buildings tabs; an office building is in a sector', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  const { C } = await import('@/lib/config');
  expect(C.bldg.f.find((f) => f.n === 'sect')).toMatchObject({ t: 'ref', ref: 'sect' });
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); });
  const click = async (re: RegExp) => act(async () => { ([...el.querySelectorAll('button')].find((b) => re.test(b.textContent || '')) as HTMLElement).click(); });
  expect(el.textContent).toContain('Home office');
  await click(/Sector \/ Locality \(2\)/);
  expect(el.textContent).toContain('Sector 62');
  expect(el.textContent).toContain('🏢 2');
  expect(el.textContent).toContain('Tower B');
  await click(/Office buildings \(3\)/);
  expect(el.textContent).toContain('Forum Mall');
  await click(/By sector/);
  const cards = [...el.querySelectorAll('.role-c')].map((c) => c.querySelector('h4')?.textContent || '');
  expect(cards.some((t) => t.includes('Sector 62'))).toBe(true);
  expect(cards.some((t) => t.includes('Koramangala'))).toBe(true);
});
