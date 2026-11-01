// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { video: [{ id: 1, title: 'Pricing talk', status: 'To watch', prio: 'Must', tags: ['marketing', 'pricing'] }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('a video asks priority and tags up front, and shows them', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Crud as any, { k: 'video', empty: '', editable: true })); });
  expect(el.textContent).toContain('Must');
  expect(el.textContent).toContain('marketing');
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /^＋/.test(b.textContent || '')) as HTMLElement).click(); });
  for (const n of ['prio', 'tags']) {
    const box = el.querySelector(`[data-f="${n}"]`) as HTMLElement;
    expect(box, n).toBeTruthy();
    expect(box.closest('.fm'), n).toBeNull();
  }
  expect(el.querySelector('[data-f="prio"]')!.textContent).toContain('Should');
});
