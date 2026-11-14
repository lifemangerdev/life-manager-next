// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  sect: [{ id: 10, name: 'DLF Phase 3', city: 'Gurugram' }],
  bldg: [{ id: 20, name: 'Tower B', sect: ['10'], photo: { id: 'p', name: 'p.jpg', type: 'image/jpeg' } }],
};
const added: any[] = [], patches: any[] = [];
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add(k: string, r: any) { added.push([k, r]); }, del() {}, patch(k: string, id: any, c: any) { patches.push([k, id, c]); }, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

const tab = (el: HTMLElement, re: RegExp) => [...el.querySelectorAll('[role="tab"]')].find((b) => re.test(b.textContent || '')) as HTMLButtonElement;

it('picking a parent sector / locality fills in its city (when none is typed)', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); });
  await act(async () => { tab(el, /Sector/).click(); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Add sector \/ locality/.test(b.textContent || '')) as HTMLButtonElement).click(); });
  const form = el.ownerDocument.querySelector('form') as HTMLFormElement;
  const parent = (form.elements as any).namedItem('parent') as HTMLInputElement;
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  await act(async () => { set.call(parent, '10'); parent.dispatchEvent(new CustomEvent('chips:changed', { bubbles: true, detail: 'parent' })); });
  expect(((form.elements as any).namedItem('city') as HTMLInputElement).value).toBe('Gurugram');
});

it('the office buildings table shows the photo right after the name', async () => {
  localStorage.setItem('lifemgr-view-bldg', 'table');
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Places)); });
  await act(async () => { tab(el, /Office buildings/).click(); });
  const heads = [...el.querySelectorAll('thead th')].map((th) => (th.textContent || '').trim()).filter(Boolean);
  const i = heads.findIndex((x) => /Office building/.test(x));
  expect(heads[i + 1]).toMatch(/Photo/);
});
