// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { C, NAV, inScope } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  biz: [{ id: 'b1', name: 'My Cafe' }],
  comp: [{ id: 1, name: 'Rival Cafe', side: 'Professional', biz: ['b1'], threat: 'High', price: 'Premium', ctype: 'Direct' }, { id: 2, name: 'Tea Stall', side: 'Professional', threat: 'Low', price: 'Budget', ctype: 'Indirect' }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'work' }));

describe('⚔️ Competitors', () => {
  it('is a Lists tab only in Work mode, and a competitor is always work', () => {
    const lists = NAV.find((n) => n.k === 'lists')!;
    expect(lists.subs!.find((s: any) => s.k === 'comp')).toMatchObject({ t: 'Competitors', scope: 'work' });
    expect(inScope(C.comp, { side: 'Professional' }, 'work')).toBe(true);
    expect(inScope(C.comp, { side: 'Professional' }, 'life')).toBe(false);
  });
  it('asks what to compare: offer, prices, size, strengths, weaknesses, our edge', () => {
    const ns = C.comp.f.map((f) => f.n);
    for (const n of ['name', 'biz', 'ctype', 'threat', 'web', 'offer', 'price', 'pricing', 'mshare', 'rev', 'strength', 'weak', 'edge', 'watch', 'seen']) expect(ns).toContain(n);
    expect(C.comp.sections!.map(([t]) => t)).toEqual(['📝 Main', '📈 Market & offer', '⚖️ How we compare', '🗂️ Other']);
  });
  it('lists them, with analytics by threat', async () => {
    (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
    const { Competitors } = await import('@/components/pages/lists');
    const el = document.createElement('div'); document.body.append(el);
    await act(async () => { createRoot(el).render(h(Competitors)); });
    expect(el.textContent).toContain('Rival Cafe');
    const an = [...el.querySelectorAll('button')].find((b) => /Analytics/.test(b.textContent || '')) as HTMLButtonElement;
    await act(async () => { an.click(); });
    expect(el.textContent).toContain('Who to watch');
    expect(el.textContent).toContain('By threat level');
  });
});
