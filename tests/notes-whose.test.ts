// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  biz: [{ id: 7, name: 'Owala’s Kitchen' }], wk: [{ id: 8, company: 'Wayvane' }],
  note: [{ id: 1, title: 'A', share: 'Personal', html: '' }, { id: 2, title: 'B', share: 'Work', biz: ['7'], html: '' }, { id: 3, title: 'C', share: 'Work', biz: ['wk:8'], html: '' }, { id: 4, title: 'D', html: '' }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('each note shows whether it is personal or work, and which work', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Notes } = await import('@/components/pages/notes');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(Notes)); });
  const card = (t: string) => [...el.querySelectorAll('.note')].find((c) => c.querySelector('h4')!.textContent!.includes(t))!.textContent!;
  expect(card('A')).toContain('👤 Personal');
  expect(card('D')).toContain('👤 Personal');
  expect(card('B')).toContain('💼 Work');
  expect(card('B')).toContain('Owala’s Kitchen');
  expect(card('C')).toContain('Wayvane');
  await act(async () => { root.unmount(); });
});
