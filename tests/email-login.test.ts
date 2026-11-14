// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const calls: any[] = [];
let recovery: any = null;
vi.mock('@/lib/supabase', async (o) => {
  const real = await o<any>();
  return {
    ...real, supabaseConfigured: true,
    supabase: {
      from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }), then: (r: any) => r({ data: [], error: null }) }) }),
      channel: () => ({ on() { return this; }, subscribe() { return this; } }), removeChannel() {}, rpc: async () => ({ data: null, error: null }),
      auth: {
        storageKey: 'sb-x',
        onAuthStateChange: (cb: any) => { recovery = cb; setTimeout(() => cb('INITIAL_SESSION', null), 0); return { data: { subscription: { unsubscribe() {} } } }; },
        signInWithPassword: async (a: any) => { calls.push(['in', a.email]); return { error: { message: 'Invalid login credentials' } }; },
        signUp: async (a: any) => { calls.push(['up', a.email]); return { data: { session: {} }, error: null }; },
        resetPasswordForEmail: async (email: string, o: any) => { calls.push(['reset', email, o.redirectTo]); return { error: null }; },
        updateUser: async (a: any) => { calls.push(['update', a.password]); return { error: null }; },
        signOut: async () => ({}),
      },
    },
  };
});

it('phone numbers log in exactly as before; emails log in as themselves', async () => {
  const { loginEmail, isRealEmail, phoneEmail } = await import('@/lib/supabase');
  expect(loginEmail('9876543210')).toBe(phoneEmail('9876543210'));
  expect(loginEmail(' Asha@Example.com ')).toBe('asha@example.com');
  expect(isRealEmail('asha@example.com')).toBe(true);
  expect(isRealEmail(phoneEmail('9876543210'))).toBe(false);
});

it('the login screen: 📱 Phone / ✉️ Email, email sign-up, wrong password message, and Forgot password? sends a reset link', async () => {
  const { StoreProvider } = await import('@/lib/store');
  const Shell = (await import('@/components/Shell')).default;
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(StoreProvider, null, h(Shell))); await new Promise((r) => setTimeout(r, 20)); });
  for (let i = 0; i < 20 && !el.querySelector('form'); i++) await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
  const btn = (t: string) => [...el.querySelectorAll('button, a')].find((b) => (b.textContent || '').trim() === t) as HTMLElement;
  const type = async (sel: string, v: string) => act(async () => { const i = el.querySelector(sel) as HTMLInputElement; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!; set.call(i, v); i.dispatchEvent(new Event('input', { bubbles: true })); });
  expect(el.querySelector('input[type="tel"]')).not.toBeNull(); // phone first, as before
  await act(async () => { btn('✉️ Email').click(); });
  await type('input[type="email"]', 'asha@example.com');
  await type('input[type="password"]', 'a-long-password');
  await act(async () => { (el.querySelector('form') as HTMLFormElement).requestSubmit(); await new Promise((r) => setTimeout(r, 10)); });
  expect(calls.at(-1)).toEqual(['in', 'asha@example.com']);
  expect(el.textContent).toContain('Email or password is incorrect.');
  await act(async () => { btn('Forgot password?').click(); });
  await type('input[type="email"]', 'asha@example.com');
  await act(async () => { (el.querySelector('form') as HTMLFormElement).requestSubmit(); await new Promise((r) => setTimeout(r, 10)); });
  expect(calls.at(-1)[0]).toBe('reset');
  expect(calls.at(-1)[1]).toBe('asha@example.com');
  expect(el.textContent).toContain('A link to set a new password is on its way');
});
