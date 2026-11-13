// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  bldg: [{ id: 30, name: 'Tower B' }],
  biz: [{ id: 7, name: 'Wayvane' }],
  con: [{ id: 1, name: 'Ravi', biz: ['7'], side: 'Professional', bizRel: ['Lead'] }],
  ven: [
    { id: 20, name: 'Acme Corp', share: 'Work', biz: ['7'], isLead: true, bldg: '30' },
    { id: 21, name: 'Globex', share: 'Work', biz: ['7'], isCust: true },
    { id: 22, name: 'Paper shop', share: 'Work', biz: ['7'] },
  ],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'work' }));

it('My Contacts (work) has Lead (company) and Customer (company) tabs for each business’s organizations', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.clear();
  const { Contacts } = await import('@/components/pages/people');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Contacts)); });
  const click = async (re: RegExp) => act(async () => { ([...el.querySelectorAll('button')].find((b) => re.test(b.textContent || '')) as HTMLElement).click(); });
  await click(/Wayvane/);
  await click(/Lead \(company\)/);
  expect(el.textContent).toContain('Acme Corp');
  // the company's building after its name
  expect(el.textContent).toContain('Acme Corp (Tower B)');
  expect(el.textContent).not.toMatch(/Globex|Paper shop/);
  await click(/Customer \(company\)/);
  expect(el.textContent).toContain('Globex');
  expect(el.textContent).not.toMatch(/Acme Corp|Paper shop/);
});
