// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { pcat: [{ id: 1, name: 'Health', icon: '💪', color: '#ff0000' }], wcat: [{ id: 1, name: 'Kitchen', icon: '🍳', color: '#00ff00' }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('the Areas gallery leaves out each area’s icon and chart colour', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-pcat', 'gallery');
  const { LifeAreas } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(LifeAreas)); });
  const card = el.querySelector('.ccard') as HTMLElement;
  expect(card.textContent).toContain('Health');
  expect(card.textContent).not.toMatch(/Chart colou?r|#ff0000|Icon|💪/);
});
