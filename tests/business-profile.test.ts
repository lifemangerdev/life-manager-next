// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { today } from '@/lib/util';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let scope = 'work';
const data: Record<string, any[]> = {
  biz: [{ id: 'b1', name: 'Owala’s Kitchen', status: 'Active', role: 'Founder', tagline: 'Home-style meals', industry: 'Food', fullAddr: 'Shop 4, Galleria, DLF 4, Gurugram 122009', ig: 'https://instagram.com/owalas', partners: ['Asha'] }, { id: 'b2', name: 'Old Shop', status: 'Closed' }],
  con: [{ id: 1, name: 'Ravi', biz: ['b1'], bizRel: ['Team'] }, { id: 2, name: 'Asha', biz: ['b1'], bizRel: ['Customer'] }],
  ven: [{ id: 1, name: 'Metro', biz: ['b1'] }],
  inc: [{ id: 1, biz: 'b1', amt: 5000, date: today() }],
  exp: [{ id: 1, biz: 'b1', amt: 2000, date: today() }],
};
const patches: any[] = [];
const keys: any[] = [];
const store: any = { S: { prof: {}, me: { name: 'Dev' }, missions: { b1: { vision: 'Every home eats well', mission: 'Fresh meals daily' } } }, list: (k: string) => data[k] || [], add() {}, del() {}, patch: (k: string, id: any, ch: any) => patches.push([k, id, ch]), setKey: (k: string, v: any) => keys.push([k, v]), replaceAll() {}, vault: 'off' };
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
  // 🌟 vision and mission come from Vision and Goals (this business's statement) and are saved back there
  expect((form.elements.namedItem('vision') as HTMLTextAreaElement).value).toBe('Every home eats well');
  expect((form.elements.namedItem('brief') as HTMLTextAreaElement).value).toBe('');
  expect(el.querySelector('button[aria-label="Copy Business brief"]')).toBeTruthy();
  (form.elements.namedItem('brief') as HTMLTextAreaElement).value = 'Fresh meals prepared daily for local families.';
  (form.elements.namedItem('mission') as HTMLTextAreaElement).value = 'Fresh, home-style meals every day';
  // 🏠 the full address can be copied (what's typed, saved or not); 🔗 Website is under 🌐 Online
  expect(el.querySelector('button[aria-label="Copy Full address"]')).toBeTruthy();
  const online = [...el.querySelectorAll('.card')].find((c) => /🌐 Online/.test(c.textContent || '')) as HTMLElement;
  expect(online.querySelector('[name="web"]')).toBeTruthy();
  const contact = [...el.querySelectorAll('.card')].find((c) => /📞 Contact/.test(c.textContent || '')) as HTMLElement;
  expect(contact.querySelector('[name="web"]')).toBeNull();
  // 📋 a saved link can be copied
  expect(el.querySelector('button[aria-label="Copy Instagram"]')).toBeTruthy();
  // 🤝 ownership is edited here too
  (form.elements.namedItem('stake') as HTMLInputElement).value = '60';
  (form.elements.namedItem('partners') as HTMLInputElement).value = 'Asha, Ravi';
  patches.length = 0;
  await act(async () => { form.requestSubmit(); });
  expect(patches.find(([k, id]) => k === 'biz' && id === 'b1')?.[2]).toEqual(expect.objectContaining({ brief: 'Fresh meals prepared daily for local families.', stake: 60, partners: ['Asha', 'Ravi'], role: 'Founder' }));
  expect(keys.at(-1)).toEqual(['missions', { b1: { vision: 'Every home eats well', mission: 'Fresh, home-style meals every day' } }]);
  expect('mission' in patches.find(([k, id]) => k === 'biz' && id === 'b1')![2]).toBe(false);
});

it('👤 outside Work mode it is your own profile', async () => {
  scope = 'life';
  const { Profile } = await import('@/components/pages/settings');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Profile)); });
  expect(el.querySelector('form.bizprof')).toBeNull();
  expect(el.textContent).toContain('Dev');
});
