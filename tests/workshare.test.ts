// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { sealShare } from '@/lib/share';
import { workSnapshot } from '@/lib/workshare';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const S: any = {
  me: { name: 'SECRETNAME', email: 'SECRET@x.test' },
  prof: { cur: 'INR', mode: 'light', email: 'SECRETPROF', workShare: { id: 'a', code: 'SECRETCODE' } },
  pcat: [{ id: 1, name: 'Work' }, { id: 2, name: 'Health' }],
  biz: [{ id: 7, name: 'Acme', photo: { id: 'f', name: 'SECRETFILE' } }], wcat: [{ id: 1, name: 'Sales' }],
  todo: [
    { id: 1, text: 'Call lead', cat: 'Work', status: 'Not started', photo: { id: 'p', name: 'SECRETPIC' }, pics: [{ id: 'q', name: 'SECRETPIC2' }] },
    { id: 2, text: 'SECRETGYM', cat: 'Health', status: 'Not started' },
  ],
  hab: [{ id: 1, name: 'Sales calls', cat: 'Work', rec: 'Daily', log: {} }, { id: 2, name: 'SECRETRUN', cat: 'Health', rec: 'Daily', log: {} }],
  exp: [{ id: 1, desc: 'Ads', amt: 100, date: '2026-11-01', biz: ['7'], share: 'Work' }, { id: 2, desc: 'SECRETFOOD', amt: 5, date: '2026-11-01', share: 'Personal' }],
  con: [{ id: 1, name: 'Client', share: 'Work', biz: ['7'] }, { id: 2, name: 'SECRETMUM' }],
  jr: [{ id: 1, text: 'SECRETJOURNAL' }], pw: [{ id: 1, site: 'SECRETSITE', pw: 'SECRETPW', share: 'Work' }], adh: [{ id: 1, no: 'SECRETID' }],
  word: [{ id: 1, word: 'SECRETWORD' }], meal: [{ id: 1, food: 'SECRETMEAL' }],
};

const rpc = vi.fn();
vi.mock('@/lib/supabase', () => ({ supabase: { rpc: (...a: any[]) => rpc(...a), from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }), order: () => ({ range: async () => ({ data: [] }) }) }), order: () => ({ range: async () => ({ data: [] }) }) }) }), auth: { onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }), getSession: async () => ({ data: { session: null } }) }, channel: () => ({ on() { return this; }, subscribe() { return this; } }), removeChannel() {} }, supabaseConfigured: true }));

it('only work rows and labels are ever sent', () => {
  const text = JSON.stringify(workSnapshot(S));
  expect(text.match(/SECRET\w*/g)).toBeNull();
  for (const x of ['Call lead', 'Sales calls', 'Ads', 'Client', 'Acme', 'Sales']) expect(text).toContain(x);
});

it('the link and code open a read-only Work side, and a wrong code does not', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  (window as any).scrollTo = () => {};
  rpc.mockImplementation(async () => ({ data: await sealShare({ at: 'now', S: workSnapshot(S) }, 'MY-SECRET-CODE', 200) }));
  location.hash = '#abc';
  const { WorkAccess } = await import('@/app/work-access/view');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(WorkAccess)); });
  const enter = async (code: string) => {
    const form = el.querySelector('form') as HTMLFormElement;
    (form.elements.namedItem('code') as HTMLInputElement).value = code;
    await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 100)); });
  };
  await enter('wrong');
  expect(el.textContent).toContain('isn’t right');
  await enter('MY-SECRET-CODE');
  expect(el.textContent).toContain('View only');
  const nav = el.querySelector('nav')!;
  expect(nav.textContent).toContain('Todo');
  for (const hidden of ['Settings', 'Journal', 'Diet', 'Docs', 'Photos', 'Study']) expect(nav.textContent).not.toContain(hidden);
  const open = async (name: string) => {
    await act(async () => { ([...nav.querySelectorAll('button')].find((b) => (b.textContent || '').includes(name)) as HTMLElement).click(); });
    await act(async () => { await new Promise((r) => setTimeout(r, 300)); });
  };
  await open('Todo');
  await act(async () => { ([...el.querySelectorAll('main button')].find((b) => /Tasks/.test(b.textContent || '')) as HTMLElement | undefined)?.click(); });
  expect(el.textContent).toContain('Call lead');
  expect(el.textContent).not.toContain('SECRET');
  expect([...el.querySelectorAll('main button')].filter((b) => /^＋/.test(b.textContent || '') || b.getAttribute('title') === 'Edit' || b.getAttribute('title') === 'Delete')).toEqual([]);
  // every section they can open draws without crashing
  for (const name of [...nav.querySelectorAll('button .lbl')].map((x) => (x.textContent || '').trim())) {
    await open(name);
    expect(el.querySelector('main')).toBeTruthy();
    expect(el.textContent).not.toContain('SECRET');
  }
}, 60000);
