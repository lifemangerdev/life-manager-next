import { expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({ finish: null as any, writes: [] as any[], filters: [] as any[] }));
vi.mock('@/lib/supabase', () => ({
  supabaseConfigured: true, emailPhone: () => '', phoneEmail: (p: string) => p,
  supabase: { from: () => {
    const query: any = { select: () => query, eq: (k: string, v: any) => { state.filters.push([k, v]); return query; },
      maybeSingle: () => new Promise((resolve) => { state.finish = resolve; }),
      upsert: async (x: any) => { state.writes.push(x); return { error: null }; } };
    return query;
  } },
}));
vi.mock('@/lib/offline', async (o) => ({ ...(await o<any>()), pendingFile: async () => undefined }));
import { setAccountOwner } from '@/lib/accountSession';
import { attDB } from '@/lib/store';
it('does not upload the original account photo to a new account after a slow read', async () => {
  setAccountOwner('original');
  const upload = attDB.upload({ id: 'same', _lite: true, caption: 'old account' });
  const result = expect(upload).rejects.toThrow('Account changed');
  setAccountOwner('new');
  state.finish({ data: { value: { id: 'same', data: 'private' } }, error: null });
  await result;
  expect(state.filters).toContainEqual(['user_id', 'original']);
  expect(state.writes).toEqual([]);
  setAccountOwner('');
});
