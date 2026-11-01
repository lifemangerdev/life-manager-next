// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { pcat: [{ id: 1, name: 'Work' }, { id: 2, name: 'Health' }], biz: [{ id: 7, name: 'Acme' }], wk: [{ id: 8, company: 'Globex' }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'work' }));

it('a new habit in work mode asks which business or job, up front', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Crud as any, { k: 'hab', empty: '', editable: true })); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /^＋/.test(b.textContent || '')) as HTMLElement).click(); });
  const box = el.querySelector('[data-f="work"]') as HTMLElement;
  expect(box.textContent).toContain('Which business or job');
  expect(box.textContent).toContain('Acme');
  expect(box.textContent).toContain('Globex');
  expect(box.closest('.fm')).toBeNull();
  expect(getComputedStyle(box).display).not.toBe('none');
  expect((el.querySelector('[name="cat"]') as HTMLSelectElement).value).toBe('Work');
});
