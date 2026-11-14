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

it('a sector / locality can be part of another: listed indented under it, and a new sub-locality takes its city', async () => {
  const { C } = await import('@/lib/config');
  expect(C.sect.f.find((f) => f.n === 'parent')).toMatchObject({ t: 'ref', ref: 'sect', search: true });
  const { newSubItem } = await import('@/components/Crud');
  expect(newSubItem(C.sect.f, 'parent', 'name', ['city'], { id: 10, name: 'DLF Phase 3', city: 'Gurugram' }, 'S Block', 99)).toMatchObject({ id: 99, name: 'S Block', parent: '10', city: 'Gurugram' });
  const src = (await import('fs')).readFileSync('components/pages/lists.tsx', 'utf8');
  expect(src).toContain('<Crud k="sect" parentField="parent" childLabel="sub-locality" inheritFromParent={[\'city\']}');
});

it('the sub-locality shows indented under its parent', async () => {
  rows.sect.push({ id: 12, name: 'S Block', city: 'Noida', parent: '10' });
  localStorage.setItem('lifemgr-view-sect', 'list');
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); });
  await act(async () => { ([...el.querySelectorAll('[role="tab"]')].find((b) => /Sector/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  const lines = [...el.querySelectorAll('.lines .line')];
  const names = lines.map((l) => (l.textContent || '').match(/Sector 62|S Block|Koramangala/)?.[0]);
  expect(names.indexOf('S Block')).toBe(names.indexOf('Sector 62') + 1);
  expect(lines[names.indexOf('S Block')].classList.contains('child')).toBe(true);
  rows.sect.pop();
});
