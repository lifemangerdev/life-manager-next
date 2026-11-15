// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const store: any = { S: { prof: {}, me: {} }, list: () => [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'work' }));

it('👤 adding a contact: only Main open, the other boxes folded; ⊞ Expand all / ⊟ Collapse all', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  let api: any;
  await act(async () => { createRoot(el).render(h(Crud as any, { k: 'con', empty: '', editable: true, controller: (a: any) => (api = a) })); });
  await act(async () => { api.add(); });
  const boxes = [...document.querySelectorAll('form fieldset.fsect')] as HTMLElement[];
  expect(boxes.length).toBeGreaterThan(2);
  expect(boxes.map((b) => b.classList.contains('shut'))).toEqual(boxes.map((_, i) => i > 0));
  const expand = [...document.querySelectorAll('form .fsect-all button')].find((b) => /Expand all/.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { expand.click(); });
  expect(boxes.some((b) => b.classList.contains('shut'))).toBe(false);
  // one box on its own
  await act(async () => { (boxes[1].querySelector('.fsect-tog') as HTMLButtonElement).click(); });
  expect(boxes[1].classList.contains('shut')).toBe(true);
});

it('🎭 Known as is a searchable dropdown (Figures)', async () => {
  const { C } = await import('@/lib/config');
  expect(C.nm.f.find((f) => f.n === 'roles')).toMatchObject({ t: 'multi', search: true });
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  let api: any;
  await act(async () => { createRoot(el).render(h(Crud as any, { k: 'nm', empty: '', editable: true, controller: (a: any) => (api = a) })); });
  await act(async () => { api.add(); });
  const wrap = el.querySelector('form [data-f="roles"]') as HTMLElement;
  expect(wrap.querySelector('input[type="search"]')).toBeTruthy();
  expect(wrap.querySelectorAll('input[type="checkbox"]').length).toBe(0);
});
