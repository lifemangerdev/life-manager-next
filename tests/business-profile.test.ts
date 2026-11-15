// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let scope = 'work';
const data: Record<string, any[]> = {
  biz: [{ id: 'b1', name: 'Owala’s Kitchen', status: 'Active', role: 'Founder', tagline: 'Home-style meals', industry: 'Food', ig: 'https://instagram.com/owalas', partners: ['Asha'] }, { id: 'b2', name: 'Old Shop', status: 'Closed' }],
  con: [{ id: 1, name: 'Ravi', biz: ['b1'], bizRel: ['Team'] }, { id: 2, name: 'Asha', biz: ['b1'], bizRel: ['Customer'] }],
  ven: [{ id: 1, name: 'Metro', biz: ['b1'] }],
  inc: [{ id: 1, biz: 'b1', amt: 5000, date: today() }],
  exp: [{ id: 1, biz: 'b1', amt: 2000, date: today() }],
};
const patches: any[] = [];
const store: any = { S: { prof: {}, me: { name: 'Dev' } }, list: (k: string) => data[k] || [], add() {}, del() {}, patch: (k: string, id: any, ch: any) => patches.push([k, id, ch]), setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => scope }));

it('💼 in Work mode, Profile is each business’s profile: tabs, summary, and its details saved on the business', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Profile } = await import('@/components/pages/settings');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Profile)); });
  const tabs = [...el.querySelectorAll('[role="tab"]')].map((t) => t.textContent);
  expect(tabs).toEqual(['🏢 Owala’s Kitchen', '🏢 Old Shop']);
  const t = el.textContent || '';
  expect(t).toContain('Home-style meals');
  expect(t).toMatch(/Team1/); expect(t).toMatch(/Customers1/); expect(t).toMatch(/Vendors1/);
  expect(t).not.toContain('Add your name');
  const form = el.querySelector('form.bizprof') as HTMLFormElement;
  (form.elements.namedItem('gstin') as HTMLInputElement).value = '06ABCDE1234F1Z5';
  await act(async () => { form.requestSubmit(); });
  expect(patches.find(([k, id]) => k === 'biz' && id === 'b1')?.[2].gstin).toBe('06ABCDE1234F1Z5');
  // 🏭 Business nature (as on organizations; an older Industry shows in it); 📍 the address is a Google Maps search
  expect((form.elements.namedItem('bnature') as HTMLInputElement).value).toBe('Food');
  expect(form.querySelector('[name="industry"]')).toBeNull();
  expect(form.textContent).toContain('Google Maps location');
  for (const n of ['city', 'state', 'pin', 'country']) expect(form.elements.namedItem(n), n).toBeTruthy();
  // 📋 a saved link can be copied
  expect(el.querySelector('button[aria-label="Copy Instagram"]')).toBeTruthy();
  // 🤝 ownership is edited here too
  (form.elements.namedItem('stake') as HTMLInputElement).value = '60';
  (form.elements.namedItem('partners') as HTMLInputElement).value = 'Asha, Ravi';
  patches.length = 0;
  await act(async () => { form.requestSubmit(); });
  expect(patches.find(([k, id]) => k === 'biz' && id === 'b1')?.[2]).toEqual(expect.objectContaining({ stake: 60, partners: ['Asha', 'Ravi'], role: 'Founder' }));
});

it('👤 outside Work mode it is your own profile', async () => {
  scope = 'life';
  const { Profile } = await import('@/components/pages/settings');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Profile)); });
  expect(el.querySelector('form.bizprof')).toBeNull();
  expect(el.textContent).toContain('Dev');
});
