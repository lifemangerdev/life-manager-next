// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  sch: [{ id: 1, title: 'Morning', rec: 'Daily', from: '06:00', to: '07:00', sub: [{ t: 'Stretch', m: 15 }, { t: 'Run' }] }],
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
    if (k === 'sch') {
      const { setFieldValue } = await import('@/components/Crud');
      const table = [...el.querySelectorAll<HTMLButtonElement>('.vtog button')].find((button) => button.textContent?.trim().endsWith('Table'))!;
      await act(async () => table.click());
      await act(async () => el.querySelector<HTMLButtonElement>('[aria-label="Edit Morning"]')!.click());
      const why = document.querySelector<HTMLInputElement>('[aria-label="Why for Stretch"]')!;
      expect(why.required).toBe(false);
      await act(async () => setFieldValue(why, 'To warm up'));
      await act(async () => { why.form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
      expect(rows[k][0].sub[0].why).toBe('To warm up');
      await draw();
      for (const view of ['Table', 'List']) {
        const toggle = [...el.querySelectorAll<HTMLButtonElement>('.vtog button')].find((button) => button.textContent?.trim().endsWith(view))!;
        await act(async () => { toggle.click(); });
        expect([...el.querySelectorAll('.chk-view .chk-t')].map((label) => label.textContent)).toEqual([
          'Do Stretch for 15 min (0.25 hr) to warm up',
          'Do Run',
        ]);
      }
    }
    await act(async () => { root.unmount(); });
  });
}
