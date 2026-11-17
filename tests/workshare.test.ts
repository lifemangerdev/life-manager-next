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

it('shares only the jobs and businesses picked', async () => {
  const { workKeysOf } = await import('@/lib/workshare');
  expect(workKeysOf({ biz: ['7', 'wk:8'], work: 'frl:3' })).toEqual(['biz:7', 'wk:8', 'frl:3']);
  expect(workKeysOf({ work: 8 })).toEqual(['wk:8']);
  const data = {
    prof: {}, biz: [{ id: 7, name: 'Acme' }, { id: 9, name: 'OTHERBIZ' }], wk: [{ id: 8, company: 'Globex' }, { id: 6, company: 'OTHERJOB' }], frl: [{ id: 3, client: 'OTHERCLIENT' }],
    todo: [
      { id: 1, text: 'For Acme', cat: 'Work', biz: ['7'] }, { id: 2, text: 'For Globex', cat: 'Work', work: '8' }, { id: 3, text: 'OTHERTASK', cat: 'Work', work: 'biz:9' },
      { id: 4, text: 'OTHERJOBTASK', cat: 'Work', work: '6' }, { id: 5, text: 'GENERALTASK', cat: 'Work' }, { id: 6, text: 'Both of them', cat: 'Work', biz: ['7', '9'] },
    ],
  };
  const only = ['biz:7', 'wk:8'];
  const text = JSON.stringify(workSnapshot(data, { only }));
  expect(text.match(/OTHER\w*|GENERAL\w*/g)).toBeNull();
  for (const x of ['For Acme', 'For Globex', 'Both of them', 'Acme', 'Globex']) expect(text).toContain(x);
  expect(JSON.stringify(workSnapshot(data, { only, general: true }))).toContain('GENERALTASK');
  // nothing ticked shares nothing
  const none = JSON.stringify(workSnapshot(data, { only: [] }));
  expect(none).not.toContain('For Acme');
  expect(none).not.toContain('Acme');
  // a link from before this could be chosen shares all of it
  expect(JSON.stringify(workSnapshot(data))).toContain('OTHERTASK');
});

it('the link and code open a read-only Work side, and a wrong code does not', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  (window as any).scrollTo = () => {};
  rpc.mockImplementation(async () => ({ data: await sealShare({ at: 'now', S: workSnapshot(S) }, 'MY-SECRET-CODE', 200) }));
  location.hash = '#abc';
  const { WorkAccess } = await import('@/app/work-access/view');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(WorkAccess)); });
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
  expect(nav.textContent).toContain('Vision and Goals'); // (Todo is inside it)
  for (const hidden of ['Settings', 'Journal', 'Diet', 'Docs', 'Photos', 'Study']) expect(nav.textContent).not.toContain(hidden);
  const open = async (name: string) => {
    await act(async () => { ([...nav.querySelectorAll('button')].find((b) => (b.textContent || '').includes(name)) as HTMLElement).click(); });
    // pages load on demand: wait until the page is there, not its loading placeholder
    await vi.waitFor(async () => {
      await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
      expect([...el.querySelectorAll('main [role="status"]')].some((x) => x.textContent === 'Loading…')).toBe(false);
    }, { timeout: 15000, interval: 100 });
  };
  // Todo is a tab of Vision and Goals
  await open('Vision and Goals');
  await act(async () => { ([...el.querySelectorAll('main [role="tab"]')].find((b) => /Todo/.test(b.textContent || '')) as HTMLElement | undefined)?.click(); });
  expect(el.textContent).toContain('Call lead');
  expect(el.textContent).not.toContain('SECRET');
  expect([...el.querySelectorAll('main button')].filter((b) => /^＋/.test(b.textContent || '') || b.getAttribute('title') === 'Edit' || b.getAttribute('title') === 'Delete')).toEqual([]);
  // S goes to this list's search bar
  (document.activeElement as HTMLElement | null)?.blur?.();
  await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', bubbles: true })); });
  expect((document.activeElement as HTMLElement).className).toContain('lsearch');
  (document.activeElement as HTMLElement).blur();
  // every section they can open draws without crashing
  for (const name of [...nav.querySelectorAll('button .lbl')].map((x) => (x.textContent || '').trim())) {
    await open(name);
    expect(el.querySelector('main')).toBeTruthy();
    expect(el.textContent).not.toContain('SECRET');
  }
  // nothing left running to answer after the test has ended
  await act(async () => { root.unmount(); await new Promise((r) => setTimeout(r, 200)); });
}, 60000);

it('ticks wait for Save', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { StoreCtx } = await import('@/lib/store');
  const { WorkShareSettings } = await import('@/components/WorkShare');
  const setKey = vi.fn();
  const data: any = { biz: [{ id: 7, name: 'Acme' }, { id: 9, name: 'Beta' }] };
  const value: any = { S: { prof: { workShare: { id: 'a', code: 'ABCDEFGH', only: ['biz:7'], general: false } } }, list: (k: string) => data[k] || [], setKey };
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(StoreCtx.Provider, { value }, h(WorkShareSettings))); });
  const save = () => [...el.querySelectorAll('button')].find((b) => b.textContent === 'Save') as HTMLButtonElement;
  expect(save().disabled).toBe(true);
  const beta = [...el.querySelectorAll('.wsh-pick')].find((l) => l.textContent!.includes('Beta'))!.querySelector('input') as HTMLInputElement;
  await act(async () => { beta.click(); });
  expect(setKey).not.toHaveBeenCalled();
  expect(save().disabled).toBe(false);
  await act(async () => { save().click(); });
  expect(setKey.mock.calls[0][1].workShare).toMatchObject({ id: 'a', code: 'ABCDEFGH', only: ['biz:7', 'biz:9'], general: false });
});
