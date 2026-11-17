// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const server: Record<string, any> = { todo: { value: [{ id: 1, text: 'Task' }], updated_at: 'one' }, exp: { value: [{ id: 2, desc: 'Tea', amt: 100 }], updated_at: 'one' }, bank: { value: [{ id: 3, bal: 900 }], updated_at: 'one' } };
vi.mock('@/lib/supabase', () => ({ supabaseConfigured: true, emailPhone: () => '', phoneEmail: (x: string) => x,
  supabase: { from: () => {
    const query: any = { select: () => query, eq: () => query, in: () => query,
      then: (ok: any) => Promise.resolve({ data: Object.entries(server).map(([key, row]) => ({ key, ...row })), error: null }).then(ok) };
    return query;
  }, channel: () => ({ on() { return this; }, subscribe() { return this; } }), removeChannel() {},
  auth: { onAuthStateChange: (cb: any) => { setTimeout(() => cb('INITIAL_SESSION', { user: { id: 'owner' } }), 0); return { data: { subscription: { unsubscribe() {} } } }; } } },
}));
vi.mock('@/lib/offline', async (original) => ({ ...(await original<any>()), readSnapshot: async () => null, writeSnapshot: async () => {}, pendingFiles: async () => [] }));
it('restores a deleted expense and its balance effect as one recoverable action', async () => {
  const { StoreProvider, useStore } = await import('@/lib/store');
  let store: any;
  const Probe = () => { store = useStore(); return null; };
  const root = createRoot(document.createElement('div'));
  await act(async () => { root.render(h(StoreProvider, null, h(Probe))); });
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 30)); });
  await act(async () => { store.transaction(() => { store.del('exp', 2); store.patch('bank', 3, { bal: 1000 }); }); });
  expect(store.list('exp')).toEqual([]);
  expect(store.S._trash).toHaveLength(1);
  expect(store.S._trash[0].changes[0].key).toBe('bank');
  await act(async () => { store.patch('bank', 3, { bal: 1200 }); });
  await act(async () => { store.restoreDeleted(store.S._trash[0].id); });
  expect(store.list('exp')[0].desc).toBe('Tea');
  expect(store.list('bank')[0].bal).toBe(1100);
  expect(store.S._trash).toEqual([]);
  await act(async () => { store.add('todo', { id: 4, text: 'Child', parent: 1 }); });
  await act(async () => { store.transaction(() => { store.patch('todo', 4, { parent: '' }); store.del('todo', 1); }); });
  await act(async () => { store.restoreDeleted(store.S._trash[0].id); });
  expect(store.list('todo').find((r: any) => r.id === 4).parent).toBe(1);
  await act(async () => { root.unmount(); });
});
