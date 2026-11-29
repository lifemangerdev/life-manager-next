// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { sw: [{ id: 4, name: 'Zomato', share: 'Personal' }], pw: [{ id: 9, sw: '4', site: 'Zomato', user: 'asha', email: 'asha@x.com', pw: 'old-pass' }] };
const ops: any[] = [];
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add: (k: string, r: any) => ops.push(['add', k, r]), del() {}, patch: (k: string, id: any, ch: any) => ops.push(['patch', k, id, ch]), setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🔑 Software: change a linked login’s password (and add a login) from the app’s row', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-sw', 'table');
  const { Software } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Software)); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => b.textContent === '🔑 Edit') as HTMLButtonElement).click(); });
  const form = [...document.querySelectorAll('form')].find((f) => f.querySelector('input[name="pw"]')) as HTMLFormElement;
  const pw = form.querySelector('input[name="pw"]') as HTMLInputElement;
  expect(pw.value).toBe('old-pass');
  await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(pw, 'new-pass-123'); pw.dispatchEvent(new Event('input', { bubbles: true })); });
  await act(async () => { form.requestSubmit(); });
  expect(ops[0]).toEqual(['patch', 'pw', 9, expect.objectContaining({ pw: 'new-pass-123', user: 'asha' })]);
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => b.textContent === '＋ Add login') as HTMLButtonElement).click(); });
  const f2 = [...document.querySelectorAll('form')].find((f) => f.querySelector('input[name="pw"]') && (f.querySelector('input[name="user"]') as HTMLInputElement).value === '') as HTMLFormElement;
  await act(async () => { f2.requestSubmit(); });
  expect(ops.at(-1)).toEqual(['add', 'pw', expect.objectContaining({ sw: '4', site: 'Zomato' })]);
});

it('🔒 Software rows show each login’s password hidden: tap to see it, 📋 to copy', async () => {
  const { Software } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Software)); });
  const dots = [...el.querySelectorAll('.mask-cp span')].find((x) => x.textContent === '••••••••') as HTMLElement;
  expect(dots).toBeTruthy();
  expect(el.textContent).not.toContain('old-pass');
  await act(async () => { dots.click(); });
  expect(el.textContent).toContain('old-pass');
  expect(el.querySelector('.mask-cp button[aria-label^="Copy the Zomato password"], .mask-cp button[title^="Copy the Zomato password"]')).toBeTruthy();
});

it('Email Accounts includes older mail logins and defaults new logins to Email', async () => {
  const { Passwords } = await import('@/components/pages/lists');
  const original = data.pw;
  data.pw = [
    { id: 10, site: 'Gmail', share: 'Personal' },
    { id: 11, site: 'Outlook calendar', share: 'Personal', type: 'Other' },
    { id: 12, site: 'Company inbox', share: 'Personal', type: 'Email' },
  ];
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  try {
    await act(async () => root.render(h(Passwords)));
    const mail = [...el.querySelectorAll('button')].find((button) => button.textContent === '📧 Email accounts')!;
    await act(async () => mail.click());
    expect(el.textContent).toContain('Gmail');
    expect(el.textContent).toContain('Company inbox');
    expect(el.textContent).not.toContain('Outlook calendar');
    await act(async () => el.querySelector<HTMLButtonElement>('.addbtn')!.click());
    const type = document.querySelector<HTMLSelectElement>('form select[name="type"]')!;
    expect(type.value).toBe('Email');
  } finally {
    await act(async () => root.unmount());
    el.remove();
    data.pw = original;
    history.replaceState(null, '', '/');
  }
});

it('links software to a saved email account by ID', async () => {
  const { Software } = await import('@/components/pages/lists');
  const original = data.pw;
  data.pw = [
    { id: 10, site: 'Gmail', email: 'personal@example.com' },
    { id: 11, site: 'Outlook calendar', type: 'Other' },
    { id: 12, site: 'Company inbox', email: 'work@example.com', type: 'Email' },
  ];
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  try {
    localStorage.setItem('lifemgr-view-sw', 'table');
    await act(async () => root.render(h(Software)));
    await act(async () => el.querySelector<HTMLButtonElement>('button[title="Edit"]')!.click());
    const picker = document.querySelector<HTMLInputElement>('[aria-label="Email account"]')!;
    const form = picker.form!;
    await act(async () => picker.focus());
    const options = [...form.querySelectorAll('[role="option"]')];
    expect(options.map((option) => option.textContent)).toContain('personal@example.com · Gmail');
    expect(options.map((option) => option.textContent)).not.toContain('Outlook calendar');
    const account = options.find((option) => option.textContent === 'work@example.com · Company inbox')!;
    await act(async () => account.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
    await act(async () => form.requestSubmit());
    expect(ops).toContainEqual(['patch', 'sw', 4, expect.objectContaining({ emailAccount: '12' })]);
  } finally {
    await act(async () => root.unmount());
    el.remove();
    data.pw = original;
  }
});
