// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  sch: [{ id: 1, title: 'Morning', rec: 'Daily', from: '06:00', to: '07:00', sub: [{ t: 'Stretch' }, { t: 'Run' }] }],
  schi: [{ id: 2, title: 'Ideal morning', rec: 'Daily', from: '06:00', to: '07:00', sub: [{ t: 'Read' }] }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, replaceAll() {}, vault: 'off' };
store.patch = vi.fn((k: string, id: any, v: any) => { rows[k] = rows[k].map((r) => (r.id === id ? { ...r, ...v } : r)); });
store.setKey = vi.fn((k: string, v: any) => { store.S = { ...store.S, [k]: v }; });
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'all' }));

for (const [name, k, item] of [['ScheduleWeek', 'sch', 'Stretch'], ['ScheduleIdeal', 'schi', 'Read']] as const) {
  it(`${name}: each click on a sub-activity’s box: ✓ done → ✕ missed → blank`, async () => {
    (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
    localStorage.setItem('lifemgr-schi-mode', 'list'); // 📋 Activities (the 🕒 Day view is the default now)
    const mod: any = await import('@/components/pages/planner');
    const el = document.createElement('div'); document.body.append(el);
    const root = createRoot(el);
    const draw = async () => { await act(async () => { root.render(h(mod[name])); }); };
    await draw();
    const btn = () => el.querySelector(`button.chk-cyc[aria-label^="${item}:"]`) as HTMLElement;
    expect(el.querySelector('.chk-miss')).toBeNull();
    await act(async () => { btn().click(); });
    await draw();
    expect(rows[k][0].sub[0].d).toBe(true);
    expect(btn().textContent).toBe('✓');
    await act(async () => { btn().click(); });
    await draw();
    expect(rows[k][0].sub[0].x).toBe(1);
    expect(rows[k][0].sub[0].d).toBe(false);
    expect(btn().textContent).toBe('✕');
    expect(el.querySelector('li.missed')).toBeTruthy();
    await act(async () => { btn().click(); });
    await draw();
    expect(rows[k][0].sub[0].x).toBeUndefined();
    expect(rows[k][0].sub[0].d).toBeFalsy();
    expect(btn().textContent).toBe('');
    await act(async () => { root.unmount(); });
  });
}
