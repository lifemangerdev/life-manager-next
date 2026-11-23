// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  schs: [{ id: 3, title: 'Pre-workout meal', from: '05:30', to: '05:45', cat: 'Health', sub: [{ t: 'Banana', d: true }] }],
  schos: [{ id: 4, title: 'Pre-workout meal', from: '10:00', to: '10:15', cat: 'Health', sub: [{ t: 'Banana' }] }],
  scho: [{ id: 5, title: 'Late walk', from: '22:00', to: '22:30', cat: 'Health' }],
};
const patch = vi.fn((k: string, id: any, ch: any) => { const r = (data[k] || []).find((x) => x.id === id); if (r) Object.assign(r, ch); });
const store: any = { S: { prof: {} }, list: (k: string) => data[k] || [], add() {}, patch };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🔗 editing an activity in one schedule tab updates it in the others (not its times or ticks)', async () => {
  const { useSyncLinked } = await import('@/components/pages/planner');
  let sync: any;
  const T = () => { sync = useSyncLinked(); return null; };
  await act(async () => { createRoot(document.createElement('div')).render(h(T)); });
  const before = { ...data.schos[0] };
  const after = { ...before, title: 'Pre-gym meal', cat: 'Diet', notes: 'Banana + coffee', delegatable: true, from: '11:00', sub: [{ t: 'Banana' }, { t: 'Coffee' }] };
  await act(async () => { await sync('schos', before, after); });
  const s = data.schs[0];
  expect(s).toMatchObject({ title: 'Pre-gym meal', cat: 'Diet', notes: 'Banana + coffee', delegatable: true, from: '05:30', to: '05:45' });
  expect(s.sub).toEqual([{ t: 'Banana', d: true }, { t: 'Coffee' }]);
  expect(data.scho[0].title).toBe('Late walk');
  // a change of times only isn't passed on
  patch.mockClear();
  await act(async () => { await sync('schs', { ...s }, { ...s, from: '06:00' }); });
  expect(patch).not.toHaveBeenCalled();
});
