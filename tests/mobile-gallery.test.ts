// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => (k === 'sk' ? [{ id: 1, title: 'Cooking' }] : k === 'tt' ? [{ id: 2, task: 'Reading', date: '2026-11-17', start: '09:00', end: '09:30', mins: 30 }] : []), add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
const pressed = (el: HTMLElement) => [...el.querySelectorAll('button[aria-pressed="true"]')].map((b) => b.textContent);

it('📱 on a phone a list opens in Gallery, remembered apart from the computer', async () => {
  const { Crud } = await import('@/components/Crud');
  const mount = async () => { const el = document.createElement('div'); document.body.append(el); await act(async () => { createRoot(el).render(h(Crud, { k: 'sk' })); }); return el; };
  (window as any).matchMedia = (q: string) => ({ matches: q.includes('max-width'), addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-sk', 'table'); // picked on the computer
  const phone = await mount();
  expect(pressed(phone).join()).toContain('Gallery');
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const computer = await mount();
  expect(pressed(computer).join()).toContain('Table');
});

it('📱 ⏱️ time entries open as a List on a phone', async () => {
  const { Crud } = await import('@/components/Crud');
  (window as any).matchMedia = (q: string) => ({ matches: q.includes('max-width'), addEventListener() {}, removeEventListener() {} });
  localStorage.removeItem('lifemgr-view-m-tt');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Crud, { k: 'tt' })); });
  expect(pressed(el).join()).toContain('List');
});
