// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let net = false; // online?
const server: Record<string, { value: any; updated_at: string }> = { todo: { value: [{ id: 1, text: 'Server task' }], updated_at: 't1' } };
const snaps: Record<string, any> = {
  u1: { S: { todo: [{ id: 1, text: 'Server task' }, { id: 2, text: 'Added offline' }] }, bases: [['todo', { value: [{ id: 1, text: 'Server task' }], at: 't1' }]], dirty: ['todo'], at: 'x' },
};
const fail = { data: null, error: { message: 'TypeError: Failed to fetch' } };
// a tiny stand-in for the Supabase query builder: enough for load, save and pull
function q() {
  const st: any = { filters: {} as any };
  const b: any = {
    select: () => b, eq: (k: string, v: any) => { st.filters[k] = v; return b; }, in: () => b, maybeSingle: () => b,
    update: (v: any) => { st.update = v; return b; }, upsert: (v: any) => { st.upsert = v; return b; }, delete: () => b,
    then: (res: any, rej: any) => Promise.resolve((() => {
      if (!net) return fail;
      if (st.update) { const k = st.filters.key; if (server[k]?.updated_at !== st.filters.updated_at) return { data: [], error: null }; server[k] = { value: st.update.value, updated_at: 't2' }; return { data: [{ updated_at: 't2' }], error: null }; }
      if (st.upsert) { server[st.upsert.key] = { value: st.upsert.value, updated_at: 't2' }; return { data: [{ updated_at: 't2' }], error: null }; }
      if (st.filters.key) return { data: server[st.filters.key] ? { value: server[st.filters.key].value, updated_at: server[st.filters.key].updated_at } : null, error: null };
      return { data: Object.entries(server).map(([key, r]) => ({ key, ...r })), error: null };
    })()).then(res, rej),
  };
  return b;
}
vi.mock('@/lib/supabase', () => ({
  supabaseConfigured: true, emailPhone: () => '', phoneEmail: (p: string) => p,
  supabase: {
    from: () => q(), rpc: async () => fail,
    channel: () => ({ on() { return this; }, subscribe() { return this; } }), removeChannel() {},
    auth: { storageKey: 'sb-x-auth-token', onAuthStateChange: (cb: any) => { setTimeout(() => cb('INITIAL_SESSION', { user: { id: 'u1' } }), 0); return { data: { subscription: { unsubscribe() {} } } }; } },
  },
}));
const written: any[] = [];
vi.mock('@/lib/offline', async (o) => ({
  ...(await o<any>()),
  readSnapshot: async (id: string) => snaps[id], writeSnapshot: async (id: string, s: any) => { snaps[id] = s; written.push(s); }, dropSnapshot: async () => {},
  pendingFiles: async () => [], pendingFile: async () => undefined, queueFile: async () => {}, doneFile: async () => {},
}));

it('opens the copy on this device offline, and saves its changes once back online', async () => {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => net });
  const { StoreProvider, useStore } = await import('@/lib/store');
  let ctx: any;
  const Probe = () => { ctx = useStore(); return null; };
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(StoreProvider, null, h(Probe))); });
  await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
  expect(ctx.authenticated).toBe(true);
  expect(ctx.list('todo').map((t: any) => t.text)).toEqual(['Server task', 'Added offline']);
  expect(ctx.saveError).toMatch(/Offline/);
  // a change made offline is kept on this device
  await act(async () => { ctx.add('todo', { id: 3, text: 'Also offline' }); });
  await new Promise((r) => setTimeout(r, 1500));
  expect(snaps.u1.dirty).toContain('todo');
  expect(snaps.u1.S.todo.map((t: any) => t.id)).toEqual([1, 2, 3]);
  // back online: saved, and the message goes
  net = true;
  await act(async () => { window.dispatchEvent(new Event('online')); await new Promise((r) => setTimeout(r, 200)); });
  expect(server.todo.value.map((t: any) => t.id)).toEqual([1, 2, 3]);
  expect(ctx.saveError).toBe('');
  await act(async () => { root.unmount(); });
});
