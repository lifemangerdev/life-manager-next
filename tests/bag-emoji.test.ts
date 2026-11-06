// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { bag: [{ id: 1, name: 'Gym bag', icon: '🎒', btype: 'Backpack' }, { id: 2, name: 'Old box', btype: 'Storage box' }], bud: [] };
const store: any = { S: { prof: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('a bag can have an emoji, shown before its name', async () => {
  expect(C.bag.f.find((x) => x.n === 'icon')).toMatchObject({ l: 'Emoji', opt: true });
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Bags } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Bags)); });
  expect(el.textContent).toContain('🎒 Gym bag');
  expect(el.textContent).toContain('Old box');
});
