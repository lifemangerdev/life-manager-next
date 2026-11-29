// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  biz: [{ id: 7, name: 'Owala’s Kitchen' }],
  exp: [{ id: 1, date: today(), desc: 'Milk', amt: 60, share: 'Work', biz: ['7'], merch: 'Blinkit' }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'work' }));

it('with the middleman set, nothing says Paid to / for is unassigned, and a blank brand stays blank', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  const { Expenses } = await import('@/components/pages/finance');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Expenses)); });
  for (const v of ['Table', 'Gallery', 'List']) {
    const b = [...el.querySelectorAll('.vtog button')].find((x) => x.textContent!.includes(v)) as HTMLElement | undefined;
    if (b) await act(async () => { b.click(); });
    expect(el.textContent, v).not.toContain('Paid to / for');
    expect(el.textContent, v).toContain('Blinkit');
    const brandCells = [...el.querySelectorAll('td')].filter((td) => /Unassigned/.test(td.textContent || ''));
    const heads = [...el.querySelectorAll('thead th')].map((t) => t.textContent);
    if (v === 'Table') {
      expect(heads.length).toBeGreaterThan(0);
      expect(heads.some((t) => /Need or want/.test(t || ''))).toBe(false);
    }
    const bi = heads.findIndex((t) => /Brand/.test(t || ''));
    if (bi >= 0) expect(el.querySelectorAll('tbody tr')[0].children[bi].textContent, v).not.toContain('Unassigned');
    void brandCells;
  }
  await act(async () => { root.unmount(); });
});
