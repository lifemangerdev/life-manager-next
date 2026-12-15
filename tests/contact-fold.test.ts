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
  expect(el.querySelector('form [data-f="admire"] input[type="checkbox"]')).toBeTruthy();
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
  expect(C.nm.f.find((f) => f.n === 'admire')).toMatchObject({ t: 'checkbox', l: 'Admire?' });
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div'); document.body.append(el);
  let api: any;
  await act(async () => { createRoot(el).render(h(Crud as any, { k: 'nm', empty: '', editable: true, controller: (a: any) => (api = a) })); });
  await act(async () => { api.add(); });
  expect(el.querySelector('form [data-f="admire"] input[type="checkbox"]')).toBeTruthy();
  const wrap = el.querySelector('form [data-f="roles"]') as HTMLElement;
  expect(wrap.querySelector('input[type="search"]')).toBeTruthy();
  expect(wrap.querySelectorAll('input[type="checkbox"]').length).toBe(0);
});

it('asks for an organization only when the contact was met through one', async () => {
  const { Crud } = await import('@/components/Crud');
  const { C } = await import('@/lib/config');
  const el = document.body.appendChild(document.createElement('div'));
  const root = createRoot(el);
  let api: any;
  try {
    await act(async () => { root.render(h(Crud as any, { k: 'con', empty: '', editable: true, controller: (a: any) => (api = a) })); });
    await act(async () => { api.add(); });
    const form = el.querySelector('form')!;
    const source = form.elements.namedItem('meetSource') as HTMLSelectElement;
    const organization = form.querySelector<HTMLElement>('[data-f="meetOrg"]')!;
    const field = C.con.f.find((f) => f.n === 'meetOrg')!;
    expect([...source.options].map((option) => option.value)).toEqual(['', 'Person', 'Organization', 'Random']);
    expect(organization.hidden).toBe(true);
    for (const value of ['Organization', 'Person', 'Random']) {
      await act(async () => {
        source.value = value;
        source.dispatchEvent(new Event('change', { bubbles: true }));
      });
      expect(organization.hidden).toBe(value !== 'Organization');
      expect(field.needWhen?.(new FormData(form))).toBe(value === 'Organization');
    }
    expect(field.ref).toBe('ven');
  } finally {
    await act(async () => root.unmount());
    el.remove();
  }
});
