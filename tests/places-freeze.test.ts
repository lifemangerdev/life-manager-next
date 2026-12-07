// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const one = (name: string) => [{ id: 1, name, title: name }];
const data: Record<string, any[]> = { plc: [...one('Home'), { id: 2, name: 'Turf 24', title: 'Turf 24', ptype: 'Sports area' }, { id: 3, title: 'City Library', ptype: 'Co-study place' }, { id: 4, title: 'Maple House', ptype: 'House' }], sect: [...one('Sector 24'), { id: 2, name: 'DLF Phase 3', parent: 1 }, { id: 3, name: 'U Block', parent: 2 }], bldg: one('Tower B'), road: one('MG Road'), soc: one('Belvedere'), hotel: one('Oberoi'), banq: one('Heritage Village'), pg: one('Stanza'), school: one('DPS'), mall: one('Ambience'), metro: one('MG Road'), chowk: one('IFFCO Chowk'), cowork: one('WeWork Cyber Hub'), room: one('1RK'), plog: [{ id: 1, date: '2026-11-24', place: 'Home' }] };
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('every Places table keeps its name column (and tick box) fixed when scrolling sideways', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  for (const k of Object.keys(data)) localStorage.setItem(`lifemgr-view-${k}`, 'table');
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); });
  // 🗺️ Overview is cards, not a table
  const tabs = ([...el.querySelectorAll('[role="tab"]')] as HTMLButtonElement[]).filter((t) => t.textContent !== '🗺️ Overview');
  expect(tabs.find((tab) => tab.textContent?.includes('Co-study (Library)'))).toBeTruthy();
  for (const t of tabs) {
    await act(async () => { t.click(); });
    const table = el.querySelector('table');
    expect(table?.classList.contains('freeze'), t.textContent!).toBe(true);
    expect(table!.querySelector('td.tname'), t.textContent!).not.toBeNull();
    if (t.textContent?.includes('Co-study (Library)')) {
      expect(t.textContent).toContain('(1)');
      expect(table!.textContent).toContain('City Library');
      expect(table!.textContent).not.toContain('Turf 24');
    }
  }
});

it('every Places table has ✏️ edit on the name (shown on hover), not at the end of the row', async () => {
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); });
  for (const t of [...el.querySelectorAll('[role="tab"]')] as HTMLButtonElement[]) {
    await act(async () => { t.click(); });
    const table = el.querySelector('table');
    if (!table || table.classList.contains('all-places')) continue;
    const row = table.querySelector('tbody tr')!;
    expect(row.querySelector('td.tname .name-edit'), t.textContent!).not.toBeNull();
    expect(row.querySelector('.ract button[title="Edit"]'), t.textContent!).toBeNull();
  }
});

it('↳ Sub-localities lists only localities inside another, with their level and what they are inside', async () => {
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); });
  const sub = [...el.querySelectorAll('[role="tab"]')].find((t) => /Sub-localities \(2\)/.test(t.textContent || '')) as HTMLButtonElement;
  expect(sub).toBeTruthy();
  await act(async () => { sub.click(); });
  const text = el.querySelector('table')!.textContent || '';
  expect(text).toContain('DLF Phase 3');
  expect(text).toContain('U Block');
  expect(text).not.toContain('Sector 24U');
  expect(text).toContain('Sub-sub-locality');
  expect(text).toContain('Sector 24 › DLF Phase 3');
});

it('🏘️ Sector / Locality indents a sub-locality under its parent, and a sub-sub-locality one step further', async () => {
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); });
  const tab = [...el.querySelectorAll('[role="tab"]')].find((t) => /Sector \/ Locality/.test(t.textContent || '')) as HTMLButtonElement;
  await act(async () => { tab.click(); });
  const cell = (n: string) => [...el.querySelectorAll('td.tname')].find((td) => td.textContent?.includes(n)) as HTMLElement;
  expect(cell('DLF Phase 3').style.paddingLeft).toBe('34px');
  expect(cell('U Block').style.paddingLeft).toBe('58px');
});

it('↳ a sector’s form shows its inner sub-localities; saving keeps them in step with each one’s Sub-locality of', async () => {
  const { Places } = await import('@/components/pages/lists');
  const patches: any[] = [];
  store.patch = (k: string, id: any, ch: any) => patches.push([k, id, ch]);
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); });
  const tab = [...el.querySelectorAll('[role="tab"]')].find((t) => /Sector \/ Locality/.test(t.textContent || '')) as HTMLButtonElement;
  await act(async () => { tab.click(); });
  const edit = el.querySelector('button[aria-label="Edit Sector 24"]') as HTMLButtonElement;
  await act(async () => { edit.click(); });
  const form = document.querySelector('form') as HTMLFormElement;
  expect(form.textContent).toContain('Inner sub-localities');
  expect(new FormData(form).getAll('kids').map(String)).toEqual(['2']);
  await act(async () => { form.requestSubmit(); });
  expect(patches.some(([k, id, ch]) => k === 'sect' && id === 1 && 'kids' in ch && ch.kids === undefined)).toBe(true);
  // DLF Phase 3 stays in it: nothing unlinked
  expect(patches.some(([, id, ch]) => id === 2 && 'parent' in ch)).toBe(false);
  store.patch = () => {};
});

it('📌 a place can be pinned to the top of its tab', async () => {
  const { Places } = await import('@/components/pages/lists');
  const patches: any[] = [];
  const saved = data.mall;
  // a PIN code (Places' `pin`) is not a pin to the top
  data.mall = [{ id: 1, name: 'Ambience', pin: '122002' }, { id: 2, name: 'Zebra Mall', pin: '122001', pinned: 5 }, { id: 3, name: 'Cyber Hub', pin: '122002' }];
  store.patch = (k: string, id: any, ch: any) => patches.push([k, id, ch]);
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); });
  const tab = [...el.querySelectorAll('[role="tab"]')].find((t) => /Malls/.test(t.textContent || '')) as HTMLButtonElement;
  await act(async () => { tab.click(); });
  const names = [...el.querySelectorAll('td.tname')].map((td) => td.textContent || '');
  expect(names[0]).toContain('Zebra Mall');
  // in their own section, like the habit tracker's
  const divs = [...el.querySelectorAll('tr.hdivrow')].map((x) => x.textContent);
  expect(divs).toEqual(['📌 Pinned (1)', 'Everything else (2)']);
  const pin = el.querySelector('button[aria-label="Pin Ambience"]') as HTMLButtonElement;
  await act(async () => { pin.click(); });
  expect(patches.find(([k, id]) => k === 'mall' && id === 1)?.[2].pinned).toBeGreaterThan(0);
  data.mall = saved; store.patch = () => {};
});
