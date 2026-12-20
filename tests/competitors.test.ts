// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { C, NAV, inScope } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  biz: [{ id: 'b1', name: 'My Cafe' }],
  comp: [
    { id: 1, name: 'Rival Cafe', side: 'Professional', biz: ['b1'], threat: 'High', price: 'Premium', ctype: 'Direct' },
    { id: 2, name: 'Tea Stall', side: 'Professional', threat: 'Low', price: 'Budget', ctype: 'Substitute' },
    { id: 3, name: 'A No-Type Rival', side: 'Professional', threat: 'Low' },
  ],
};
const store: any = {
  S: { prof: {}, me: {} }, list: (k: string) => data[k] || [],
  add: (k: string, r: any) => { (data[k] ||= []).push(r); return r; },
  del: (k: string, id: any) => { data[k] = (data[k] || []).filter((x: any) => x.id !== id); },
  patch: (k: string, id: any, ch: any) => { const r = (data[k] || []).find((x: any) => x.id === id); if (r) Object.assign(r, ch); },
  setKey() {}, replaceAll() {}, vault: 'off',
};
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'work' }));

describe('⚔️ Competitors', () => {
  it('is a Lists tab only in Work mode, and a competitor is always work', () => {
    const lists = NAV.find((n) => n.k === 'lists')!;
    expect(lists.subs!.find((s: any) => s.k === 'comp')).toMatchObject({ t: 'Competitors', scope: 'work' });
    expect(inScope(C.comp, { side: 'Professional' }, 'work')).toBe(true);
    expect(inScope(C.comp, { side: 'Professional' }, 'life')).toBe(false);
  });
  it('asks what to compare: offer, prices, size and market share (no strengths, weaknesses, edge, watch list or customer rating)', () => {
    const ns = C.comp.f.map((f) => f.n);
    for (const n of ['name', 'biz', 'ctype', 'threat', 'web', 'offer', 'price', 'pricing', 'mshare', 'rev', 'seen']) expect(ns).toContain(n);
    for (const n of ['strength', 'weak', 'edge', 'watch', 'rating']) expect(ns).not.toContain(n);
    expect(C.comp.sections!.map(([t]) => t)).toEqual(['📝 Main', '📈 Market & offer', '🗂️ Other']);
  });
  it('lists them, with analytics by threat', async () => {
    (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
    const { Competitors } = await import('@/components/pages/lists');
    const el = document.createElement('div'); document.body.append(el);
    await act(async () => { createRoot(el).render(h(Competitors)); });
    expect(el.textContent).toContain('Rival Cafe');

    // 🎯 Type (optional) is offered as a sort, with rows that left it blank last
    const sort = el.querySelector('select[aria-label="Sort by"]') as HTMLSelectElement;
    expect(sort).toBeTruthy();
    expect([...sort.options].map((o) => o.textContent)).toContain('↕ By type');
    const allNames = ['A No-Type Rival', 'Rival Cafe', 'Tea Stall'];
    const names = () => [...el.querySelectorAll('table tbody tr td.tname')].map((td) => allNames.find((n) => (td.textContent || '').includes(n)) || '');
    expect(names()).toEqual(['A No-Type Rival', 'Rival Cafe', 'Tea Stall']);
    await act(async () => { sort.value = 'f:ctype'; sort.dispatchEvent(new Event('change', { bubbles: true })); });
    expect(names()).toEqual(['Rival Cafe', 'Tea Stall', 'A No-Type Rival']);

    const an = [...el.querySelectorAll('button')].find((b) => /Analytics/.test(b.textContent || '')) as HTMLButtonElement;
    await act(async () => { an.click(); });
    expect(el.textContent).toContain('Who to watch');
    expect(el.textContent).toContain('By threat level');
    const bizTab = [...el.querySelectorAll('button')].find((b) => /My Cafe/.test(b.textContent || '')) as HTMLButtonElement;
    expect(bizTab).toBeTruthy();
    await act(async () => { bizTab.click(); });
    expect(el.textContent).toContain('Rival Cafe');
    expect(el.textContent).not.toContain('Tea Stall');
  });
  it('⚔️ adding a competitor also puts it in Lists › Organization as a competitor', async () => {
    (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
    const { Competitors } = await import('@/components/pages/lists');
    const el = document.createElement('div'); document.body.append(el);
    await act(async () => { createRoot(el).render(h(Competitors)); });
    const add = [...el.querySelectorAll('button')].find((b) => /Add competitor/.test(b.textContent || '')) as HTMLButtonElement;
    expect(add).toBeTruthy();
    await act(async () => { add.click(); });
    const form = el.querySelector('form') as HTMLFormElement;
    expect(form).toBeTruthy();
    (form.elements.namedItem('name') as HTMLInputElement).value = 'Subway';
    await act(async () => { form.requestSubmit(); });
    const org = (data.ven || []).find((v: any) => v.name === 'Subway');
    expect(org).toBeTruthy();
    expect(([] as string[]).concat(org.isit || [])).toContain('Competitor');
    expect(data.comp.find((c: any) => c.name === 'Subway')?.source).toBe(`ven:${org.id}`);
  });
});
