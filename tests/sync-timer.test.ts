// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let net = true; // online?
let hangWord = false; // a save of 'word' that never finishes (e.g. a slow phone upload)
const server: Record<string, { value: any; updated_at: string }> = { word: { value: [{ id: 1, word: 'Apple' }], updated_at: 'w1' }, ttRun: { value: { task: 'Reading', start: '2026-11-06T09:00:00Z' }, updated_at: 'r1' } };
const snaps: Record<string, any> = {};
const fail = { data: null, error: { message: 'TypeError: Failed to fetch' } };
// a tiny stand-in for the Supabase query builder: enough for load, save and pull
function q() {
  const st: any = { filters: {} as any };
  const b: any = {
    select: () => b, eq: (k: string, v: any) => { st.filters[k] = v; return b; }, in: () => b, maybeSingle: () => b,
    update: (v: any) => { st.update = v; return b; }, upsert: (v: any) => { st.upsert = v; return b; }, delete: () => b,
    then: (res: any, rej: any) => Promise.resolve((() => {
      if (!net) return fail;
      if (st.update && st.filters.key === 'word' && hangWord) return new Promise(() => {});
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

it('a timer stopped on another device stops here, even while a big save is still going', async () => {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => net });
  const { StoreProvider, useStore } = await import('@/lib/store');
  let ctx: any;
  const Probe = () => { ctx = useStore(); return null; };
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(StoreProvider, null, h(Probe))); });
  await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
  expect(ctx.S.ttRun?.task).toBe('Reading');
  // this device starts saving a big change to its words, which doesn't finish
  hangWord = true;
  await act(async () => { ctx.add('word', { id: 2, word: 'Banana' }); });
  await act(async () => { await new Promise((r) => setTimeout(r, 1500)); });
  // meanwhile the timer is stopped on another device
  server.ttRun = { value: null, updated_at: 'r2' };
  await act(async () => { window.dispatchEvent(new Event('focus')); await new Promise((r) => setTimeout(r, 100)); });
  expect(ctx.S.ttRun).toBeNull();
  // and the word being saved isn't overwritten by the older copy on the server
  expect(ctx.list('word').map((w: any) => w.word)).toEqual(['Apple', 'Banana']);
  await act(async () => { root.unmount(); });
});
