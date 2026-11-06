// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { inCat, lifeAreaGroups } from '@/components/CategoryPage';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  todo: [{ id: 1, text: 'Book a checkup', cat: 'Health', status: 'Open' }, { id: 2, text: 'Pay rent', cat: 'Home', status: 'Open' }],
  hab: [{ id: 3, name: 'Walk', cat: 'Health › Fitness', rec: 'Daily', log: {} }],
  word: [{ id: 4, word: 'Cardio', area: 'Health' }],
};
const store: any = { S: { prof: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

describe('🗂️ a category as a page', () => {
  it('counts a category and its subs', () => {
    expect(inCat('Health › Fitness', 'Health')).toBe(true);
    expect(inCat('Healthcare', 'Health')).toBe(false);
    expect(lifeAreaGroups().map((g) => g.k)).toEqual(expect.arrayContaining(['todo', 'hab', 'sch', 'schi', 'goal', 'tt', 'word']));
  });
  it('a life area shows everything filed under it, list by list', async () => {
    (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
    const { CategoryPage } = await import('@/components/CategoryPage');
    const el = document.createElement('div'); document.body.append(el);
    await act(async () => { createRoot(el).render(h(CategoryPage, { cat: { name: 'Health', icon: '🩺' }, kind: '🧭 Life area', groups: lifeAreaGroups(), onBack() {} })); });
    const text = el.textContent || '';
    expect(text).toContain('🩺 Health');
    expect(text).toContain('Book a checkup');
    expect(text).toContain('Walk');
    expect(text).toContain('Cardio');
    expect(text).not.toContain('Pay rent');
  });
});
