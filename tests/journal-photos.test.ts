// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const pics = [{ id: 'link-1', name: 'a.jpg', type: 'link', url: 'https://example.com/a.jpg' }, { id: 'link-2', name: 'b.jpg', type: 'link', url: 'https://example.com/b.jpg' }];
const rows: Record<string, any[]> = { jr: [{ id: 1, date: '2026-11-06', html: '<p>Good day</p>', pics }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('a journal entry holds more photos: shown on it, and asked in its form', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Journal } = await import('@/components/pages/planner');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Journal)); });
  expect(el.querySelectorAll('.picstrip img, .picstrip .picthumb').length).toBeGreaterThanOrEqual(2);
  const edit = [...el.querySelectorAll('button')].find((b) => b.getAttribute('title') === 'Edit') as HTMLElement;
  await act(async () => { edit.click(); });
  expect(document.querySelector('.morepics input[type="file"][multiple]')).toBeTruthy();
  expect(document.querySelectorAll('.morepics input[name="__pics_keep"]').length).toBe(2);
});
