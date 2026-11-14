// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let net = true; // online?
let hangWord = false; // a save of 'word' that never finishes (e.g. a slow phone upload)
const server: Record<string, { value: any; updated_at: string }> = { schi: { value: [{ id: 1, title: 'Wake up', from: '04:00' }, { id: 2, title: 'Gym', from: '06:00' }], updated_at: 's1' } };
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


const click = () => window.dispatchEvent(new Event('pointerdown'));

it('↶ Undo puts back what you just deleted or changed, newest first; changes the app makes by itself are not undone', async () => {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => net });
  const { StoreProvider, useStore } = await import('@/lib/store');
  let ctx: any;
  const Probe = () => { ctx = useStore(); return null; };
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(StoreProvider, null, h(Probe))); });
  await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
  expect(ctx.list('schi').map((r: any) => r.title)).toEqual(['Wake up', 'Gym']);
  expect(ctx.undoLabel).toBe('');
  // a change with no click or key press before it (the app's own) isn't kept for undo
  await act(async () => { ctx.patch('schi', 1, { cat: 'Health' }); await new Promise((r) => setTimeout(r, 10)); });
  await act(async () => { await new Promise((r) => setTimeout(r, 10)); });
  expect(ctx.undoLabel).toBe('');
  // you delete Gym
  click();
  await act(async () => { ctx.del('schi', 2); await new Promise((r) => setTimeout(r, 10)); });
  await act(async () => { await new Promise((r) => setTimeout(r, 10)); });
  expect(ctx.list('schi').map((r: any) => r.title)).toEqual(['Wake up']);
  expect(ctx.undoLabel).toBe('deleting');
  await new Promise((r) => setTimeout(r, 1600));
  // then rename Wake up
  click();
  await act(async () => { ctx.patch('schi', 1, { title: 'Rise' }); await new Promise((r) => setTimeout(r, 10)); });
  await act(async () => { await new Promise((r) => setTimeout(r, 10)); });
  expect(ctx.undoLabel).toBe('the change');
  await act(async () => { ctx.undo(); await new Promise((r) => setTimeout(r, 10)); });
  await act(async () => { await new Promise((r) => setTimeout(r, 10)); });
  expect(ctx.list('schi').map((r: any) => r.title)).toEqual(['Wake up']);
  expect(ctx.list('schi')[0].cat).toBe('Health');
  await act(async () => { ctx.undo(); await new Promise((r) => setTimeout(r, 10)); });
  await act(async () => { await new Promise((r) => setTimeout(r, 10)); });
  expect(ctx.list('schi').map((r: any) => r.title)).toEqual(['Wake up', 'Gym']);
  expect(ctx.undoLabel).toBe('');
});
