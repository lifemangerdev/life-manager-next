// @vitest-environment jsdom
import { Blob as NodeBlob } from 'node:buffer';
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const rows = new Map<string, { id: string; store: string; value: any }>();
const supabase = {
  from: (table: string) => {
    if (table !== 'user_files') throw new Error(`Unexpected table ${table}`);
    let where = (r: { id?: string; store: string }) => r.store === 'bak';
    const q: any = {
      select: () => q,
      eq: (k: string, v: any) => { if (k === 'user_id') return q; const prev = where; where = (r: any) => prev(r) && (k === 'store' ? r.store === v : r.id === v); return q; },
      order: () => q,
      range: () => q,
      maybeSingle: async () => {
        const hit = [...rows.values()].find((r) => where(r));
        return { data: hit ? { value: hit.value } : null, error: null };
      },
      then: (done: (x: any) => void) => done({ data: [...rows.values()].filter(where).map((r) => ({ id: r.id })), error: null }),
      upsert: async (r: any) => { rows.set(r.id, { id: r.id, store: r.store, value: r.value }); return { error: null }; },
      delete: () => {
        const dq: any = {
          eq: (k: string, v: any) => {
            if (k !== 'user_id') { const prev = where; where = (r: any) => prev(r) && (k === 'store' ? r.store === v : r.id === v); }
            return dq;
          },
          then: (done: (x: any) => void) => { for (const id of [...rows.keys()]) if (where({ id, store: 'bak' })) rows.delete(id); done({ error: null }); },
        };
        return dq;
      },
    };
    return q;
  },
};
vi.mock('@/lib/supabase', () => ({ supabase, supabaseConfigured: true }));
vi.mock('@/lib/backup', async (o) => ({ ...(await o<any>()), applyBackup: vi.fn(async () => {}) }));
const store: any = { S: { prof: {}, me: {} }, list: () => [], add() {}, del() {}, patch() {}, setKey() {}, patchProfile() {}, replaceAll() {}, vault: 'off', logout() {} };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

const { backupDB } = await import('@/lib/store');
const { SNAP_MINS, SNAP_KEEP_HOURS, snapshotDue, snapshotList, takeSnapshot, readSnapshot, pruneSnapshots, applyBackup } = await import('@/lib/backup');
(globalThis as any).__testApply = applyBackup;

beforeEach(() => { (globalThis as any).Blob = NodeBlob; rows.clear(); });

describe('🕰️ 10-minute restore points', () => {
  it('takes 10-minute data-only snapshots, leaves scheduled backups out of the restore list, and reads them back', async () => {
    const now = Date.now();
    rows.set('bak-1000-55', { id: 'bak-1000-55', store: 'bak', value: { id: 'bak-1000-55', at: new Date(1000).toISOString() } });
    await takeSnapshot({ todo: [{ id: 1, title: 'Call' }], bak: { freq: 'daily' } });
    expect(await backupDB.list()).toEqual([expect.objectContaining({ id: 'bak-1000-55', size: 55 })]);

    const snaps = await snapshotList();
    expect(snaps).toHaveLength(1);
    expect(snaps[0].id).toMatch(/^snap-\d+-\d+$/);
    expect(Math.abs(new Date(snaps[0].at).getTime() - now)).toBeLessThan(5000);
    expect(snapshotDue(snaps)).toBe(false);
    expect(snapshotDue([{ ...snaps[0], at: new Date(now - (SNAP_MINS + 1) * 60e3).toISOString() }])).toBe(true);

    const x = await readSnapshot(snaps[0].id);
    expect(x.data).toMatchObject({ todo: [{ id: 1, title: 'Call' }] });
    expect(x.data.bak).toBeUndefined(); // backup settings aren't part of a restore
  });

  it('keeps only the last 24 hours of restore points, always keeping the newest', async () => {
    const now = Date.now();
    const old = now - (SNAP_KEEP_HOURS + 2) * 3600e3;
    const recent = now - 12 * 60e3;
    rows.set(`snap-${old}-10`, { id: `snap-${old}-10`, store: 'bak', value: {} });
    rows.set(`snap-${old + 600e3}-10`, { id: `snap-${old + 600e3}-10`, store: 'bak', value: {} });
    rows.set(`snap-${recent}-10`, { id: `snap-${recent}-10`, store: 'bak', value: {} });
    await pruneSnapshots();
    expect((await snapshotList()).map((x) => x.id)).toEqual([`snap-${recent}-10`]);
  });

  it('Settings › Backup tab shows 10-minute restore steps and restores the chosen point', async () => {
    (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
    (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
    const now = Math.floor(Date.now() / 60e3) * 60e3;
    for (const [i, title] of ['Now', '10 min ago', '20 min ago'].entries()) {
      const ms = now - i * SNAP_MINS * 60e3;
      const id = `snap-${ms}-20`;
      rows.set(id, { id, store: 'bak', value: { id, at: new Date(ms).toISOString(), size: 20, data: { todo: [{ id: i, title }] } } });
    }
    const { Settings } = await import('@/components/pages/settings');
    const el = document.createElement('div'); document.body.append(el);
    const root = createRoot(el);
    await act(async () => { root.render(h(Settings)); });
    const backupTab = () => [...el.querySelectorAll('button')].find((b) => (b.textContent || '').includes('🗄️ Backup')) as HTMLButtonElement;
    await act(async () => { backupTab().click(); });
    expect(el.textContent).toContain('Restore points (every 10 minutes)');
    expect(el.querySelectorAll('.tw tbody tr').length).toBe(3);
    const slider = el.querySelector('input[aria-label="Restore time"]') as HTMLInputElement;
    expect(slider.max).toBe('2'); // 3 ten-minute steps: now, -10, -20
    const oldest = [...el.querySelectorAll('.tw tbody tr')].pop()!.querySelector('button') as HTMLButtonElement;
    await act(async () => { oldest.click(); });
    await act(async () => { ([...el.querySelectorAll('.modal button')].find((b) => b.textContent === 'Restore') as HTMLButtonElement).click(); });
    console.log('TEST APPLY CALLS:', (applyBackup as any).mock.calls.length, 'GLOBAL:', (globalThis as any).__calls);
    if (!(applyBackup as any).mock.calls.length) console.error('RESTORE NOTE:', el.textContent?.slice(0, 600));
    expect(applyBackup).toHaveBeenCalled();
    expect((applyBackup as any).mock.calls.at(-1)[0]).toMatchObject({ todo: [{ id: 2, title: '20 min ago' }] });
    await act(async () => { root.unmount(); });
    el.remove();
  });
});
