// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const calls: any[] = [];
let recovery: any = null;
// the account made with 9876543210 has asha@example.com on its Profile; its password is "right-password"
const PHONE_LOGIN = '919876543210@phone.lifemanager.app';
let tries = 0;
vi.mock('@/lib/supabase', async (o) => {
  const real = await o<any>();
  return {
    ...real, supabaseConfigured: true,
    supabase: {
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }), then: (r: any) => r({ data: [], error: null }) }) }),
      channel: () => ({ on() { return this; }, subscribe() { return this; } }), removeChannel() {},
      rpc: async (fn: string, a: any) => {
        calls.push(['rpc', fn, a.mail]);
        if (++tries > 5) return { data: null, error: { message: 'Too many tries' } };
        return { data: a.mail === 'asha@example.com' && a.pass === 'right-password' ? PHONE_LOGIN : null, error: null };
      },
      auth: {
        storageKey: 'sb-x',
        onAuthStateChange: (cb: any) => { recovery = cb; setTimeout(() => cb('INITIAL_SESSION', null), 0); return { data: { subscription: { unsubscribe() {} } } }; },
        signInWithPassword: async (a: any) => { calls.push(['in', a.email]); return a.email === PHONE_LOGIN && a.password === 'right-password' ? { data: {}, error: null } : { error: { message: 'Invalid login credentials' } }; },
        signOut: async () => ({}),
      },
    },
  };
});
void recovery;

const screen = async () => {
  const { StoreProvider } = await import('@/lib/store');
  const Shell = (await import('@/components/Shell')).default;
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(StoreProvider, null, h(Shell))); await new Promise((r) => setTimeout(r, 20)); });
  for (let i = 0; i < 20 && !el.querySelector('form'); i++) await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
  const type = async (sel: string, v: string) => act(async () => { const i = el.querySelector(sel) as HTMLInputElement; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(i, v); i.dispatchEvent(new Event('input', { bubbles: true })); });
  const submit = () => act(async () => { (el.querySelector('form') as HTMLFormElement).requestSubmit(); await new Promise((r) => setTimeout(r, 10)); });
  const btn = (t: string) => [...el.querySelectorAll('button, a')].find((b) => (b.textContent || '').trim() === t) as HTMLElement;
  return { el, type, submit, btn };
};

it('✉️ an account made with a phone number logs in with the email on its Profile (and the same password)', async () => {
  const { el, type, submit, btn } = await screen();
  await act(async () => { btn('✉️ Email').click(); });
  expect(el.textContent).toContain('Signed up with your phone number? Use the email in your Profile');
  // a wrong password: still "incorrect", and no login as the phone account is tried
  await type('input[type="email"]', 'asha@example.com');
  await type('input[type="password"]', 'wrong-password');
  await submit();
  expect(el.textContent).toContain('Email or password is incorrect.');
  expect(calls.filter((c) => c[0] === 'in').map((c) => c[1])).toEqual(['asha@example.com']);
  // the right one: logs in as the phone account
  calls.length = 0;
  await type('input[type="password"]', 'right-password');
  await submit();
  expect(calls).toEqual([['in', 'asha@example.com'], ['rpc', 'profile_email_login', 'asha@example.com'], ['in', PHONE_LOGIN]]);
  expect(el.textContent).not.toContain('incorrect');
  el.remove();
});

it('✉️ too many wrong tries: asked to wait', async () => {
  tries = 10;
  const { el, type, submit } = await screen();
  await type('input[type="email"]', 'asha@example.com');
  await type('input[type="password"]', 'whatever-password');
  await submit();
  expect(el.textContent).toContain('Too many tries just now');
});
