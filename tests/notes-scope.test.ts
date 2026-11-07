// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { note: [
  { id: 1, title: 'Diary thoughts', share: 'Personal', html: '<p>mine</p>' },
  { id: 2, title: 'Client brief', share: 'Work', html: '<p>work</p>' },
  { id: 3, title: 'Shared plan', share: 'Both', html: '<p>both</p>' },
] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'work' }));

it('in Work mode, Notes (its All tab too) show no personal notes', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Notes } = await import('@/components/pages/notes');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Notes)); });
  const allTab = [...el.querySelectorAll('.sub button')].find((b) => /All/.test(b.textContent || '')) as HTMLElement | undefined;
  if (allTab) await act(async () => { allTab.click(); });
  const text = el.textContent || '';
  expect(text).toContain('Client brief');
  expect(text).toContain('Shared plan');
  expect(text).not.toContain('Diary thoughts');
});
