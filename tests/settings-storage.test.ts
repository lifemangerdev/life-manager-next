// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { slugify } from '@/lib/slug';
import { INNER_TABS } from '@/lib/innerTabs';
import { setAccountOwner } from '@/lib/accountSession';
import { formatBytes, measureCloud, measureIndexedDb, measureLocalStorage, measureSections, utf8Bytes, valueBytes } from '@/lib/storageSize';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const hoisted = vi.hoisted(() => ({ from: null as null | ((table: string) => any) }));
vi.mock('@/lib/supabase', async (o) => ({
  ...(await o<any>()),
  supabase: {
    from: (table: string) => (hoisted.from ? hoisted.from(table) : makeQuery({ data: [], error: null })),
    auth: { getSession: async () => ({ data: { session: null } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
  },
}));

const store: any = { S: { prof: {}, me: {} }, list: () => [], add() {}, del() {}, patch() {}, setKey() {}, patchProfile() {}, replaceAll() {}, vault: 'off', loginPhone: '', logout: async () => {} };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

/** Chainable PostgREST-like query that is both awaitable and supports .range() as the final step. */
function makeQuery(result: any, log?: { ranges: [number, number][]; selects: any[] }) {
  const q: any = {
    select: (cols: string, opts?: any) => { log?.selects.push({ cols, opts }); return q; },
    eq: () => q,
    order: () => q,
    range: (a: number, b: number) => { log?.ranges.push([a, b]); return Promise.resolve(result); },
    then: (res: any, rej: any) => Promise.resolve(result).then(res, rej),
  };
  return q;
}

type FakeDbMap = Record<string, Record<string, { key: any; value: any }[]>>;

/** Minimal IndexedDB stand-in whose stores throw if getAll() is ever called. */
function makeFakeIdb(map: FakeDbMap, withDatabases = true) {
  const opened: { name: string; version?: number }[] = [];
  const closed: string[] = [];
  let getAllCalls = 0;
  const idb: any = {
    open: (name: string, version?: number) => {
      opened.push({ name, version });
      const req: any = { result: null, onsuccess: null, onerror: null, onupgradeneeded: null, onblocked: null };
      setTimeout(() => {
        if (!map[name]) { req.error = new Error('not found'); req.onerror?.(); return; }
        const names = Object.keys(map[name]);
        const list: any = [...names];
        list.item = (i: number) => list[i] ?? null;
        list.contains = (s: string) => names.includes(s);
        const db = {
          objectStoreNames: list,
          onversionchange: null as any,
          close: () => { closed.push(name); },
          transaction: () => ({
            objectStore: (s: string) => ({
              getAll: () => { getAllCalls++; throw new Error('getAll() must never be used to measure storage'); },
              openCursor: () => {
                const rows = map[name][s] || [];
                const cr: any = { result: null, onsuccess: null, onerror: null };
                let i = 0;
                const step = () => {
                  if (i >= rows.length) { cr.result = null; queueMicrotask(() => cr.onsuccess?.()); return; }
                  const row = rows[i++];
                  cr.result = { key: row.key, value: row.value, continue: () => queueMicrotask(step) };
                  queueMicrotask(() => cr.onsuccess?.());
                };
                queueMicrotask(step);
                return cr;
              },
            }),
          }),
        };
        req.result = db;
        req.onupgradeneeded?.();
        req.onsuccess?.();
      }, 0);
      return req;
    },
  };
  if (withDatabases) idb.databases = async () => Object.keys(map).map((name, i) => ({ name, version: i + 1 }));
  return { idb, opened, closed, stats: () => ({ getAllCalls }) };
}

const descriptors = {
  idb: Object.getOwnPropertyDescriptor(globalThis, 'indexedDB'),
  storage: typeof navigator !== 'undefined' ? Object.getOwnPropertyDescriptor(navigator, 'storage') : undefined,
  onLine: typeof navigator !== 'undefined' ? Object.getOwnPropertyDescriptor(navigator, 'onLine') : undefined,
};
const setProp = (target: any, key: string, value: any) => Object.defineProperty(target, key, { value, configurable: true, writable: true });

beforeEach(() => {
  localStorage.clear();
  hoisted.from = null;
  setAccountOwner('');
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
});

afterEach(() => {
  if (descriptors.idb) Object.defineProperty(globalThis, 'indexedDB', descriptors.idb); else delete (globalThis as any).indexedDB;
  if (descriptors.storage) Object.defineProperty(navigator, 'storage', descriptors.storage); else delete (navigator as any).storage;
  if (descriptors.onLine) Object.defineProperty(navigator, 'onLine', descriptors.onLine);
  setAccountOwner('');
  history.replaceState(null, '', '/');
});

it('💾 formats byte sizes from bytes up to gigabytes, and counts UTF-8 bytes', () => {
  expect(formatBytes(0)).toBe('0 B');
  expect(formatBytes(512)).toBe('512 B');
  expect(formatBytes(2048)).toBe('2 KB');
  expect(formatBytes(5 * 1048576)).toBe('5.0 MB');
  expect(formatBytes(2.5 * 1073741824)).toBe('2.50 GB');
  expect(utf8Bytes('abc')).toBe(3);
  expect(utf8Bytes('संस्कृत')).toBeGreaterThan('संस्कृत'.length);
  expect(valueBytes('a'.repeat(100))).toBe(100);
  expect(valueBytes(new Uint8Array(12))).toBe(12);
  expect(valueBytes(null)).toBe(0);
});

it('📦 measures app sections accurately on a 61,000-word vocabulary without blocking for long', async () => {
  const words = Array.from({ length: 61000 }, (_, i) => ({ id: i + 1, word: `शब्द${i}`, meaning: `meaning of word number ${i} with some detail` }));
  const S = { word: words, prof: { name: 'A', theme: 'light' }, note: ['n1', 'n2', 'n3'], _trash: [{ id: 'x' }], emptyList: [] };
  const t0 = performance.now();
  const res = await measureSections(S);
  const elapsed = performance.now() - t0;
  expect(res.sections[0].key).toBe('word');
  expect(res.sections[0].rows).toBe(61000);
  expect(res.sections[0].label).toBe('Words / vocabulary');
  expect(res.totalRows).toBe(61004);
  expect(res.totalBytes).toBe(res.sections.reduce((a, s) => a + s.bytes, 0));
  for (const [k, v] of Object.entries(S)) {
    expect(res.sections.find((s) => s.key === k)?.bytes, k).toBe(utf8Bytes(JSON.stringify(v)));
  }
  expect(res.totalBytes).toBe(Object.values(S).reduce((a, v) => a + utf8Bytes(JSON.stringify(v)), 0));
  expect(res.sections.find((s) => s.key === '_trash')?.label).toBe('Deleted items (recoverable)');
  expect(res.sections.findIndex((s) => s.key === 'word')).toBeLessThan(res.sections.findIndex((s) => s.key === 'prof'));
  expect(elapsed).toBeLessThan(3000);

  const cancel = { cancelled: true };
  const stopped = await measureSections(S, cancel);
  expect(stopped.sections.length).toBe(0);
});

it('🗄️ measures IndexedDB via cursors (never getAll), only opening databases that already exist', async () => {
  const fake = makeFakeIdb({
    'lifemgr-offline': {
      snap: [{ key: 'u1', value: { S: { word: ['a', 'b'] } } }],
      outbox: [{ key: 'u1|p|9', value: 'pending-upload-data-url' }],
    },
    'lifemgr-small-photos': { p: [{ key: '["u1","p1"]', value: 'data:image/jpeg;base64,abc' }, { key: '["u1","p2"]', value: 'data:image/jpeg;base64,def' }] },
  });
  setProp(globalThis, 'indexedDB', fake.idb);
  const res = await measureIndexedDb();
  expect(res.supported).toBe(true);
  expect(fake.stats().getAllCalls).toBe(0);
  // only databases reported by databases() are opened, and never with a version that could trigger an upgrade
  expect(fake.opened.map((o) => o.name).sort()).toEqual(['lifemgr-offline', 'lifemgr-small-photos']);
  expect(fake.opened.every((o) => o.version === undefined)).toBe(true);
  expect(fake.closed.sort()).toEqual(['lifemgr-offline', 'lifemgr-small-photos']);

  const off = res.databases.find((d) => d.name === 'lifemgr-offline')!;
  expect(off.rows).toBe(2);
  expect(off.stores.map((s) => s.name).sort()).toEqual(['outbox', 'snap']);
  expect(off.bytes).toBeGreaterThan('pending-upload-data-url'.length);
  expect(res.total).toBe(res.databases.reduce((a, d) => a + d.bytes, 0));
});

it('🗄️ without indexedDB.databases(), opens only the three known databases at their exact schema versions', async () => {
  const fake = makeFakeIdb({
    'lifemgr-offline': { snap: [{ key: 'u1', value: { a: 1 } }], outbox: [] },
    'lifemgr-small-photos': { p: [{ key: 'k', value: 'abc' }] },
    'lifemgr-photo-list': { l: [{ key: 'u1', value: [{ id: 'p1', th: 'data:image/jpeg;base64,x' }] }] },
  }, false);
  setProp(globalThis, 'indexedDB', fake.idb);
  const res = await measureIndexedDb();
  expect(res.supported).toBe(true);
  expect(fake.opened).toEqual([
    { name: 'lifemgr-offline', version: 1 },
    { name: 'lifemgr-small-photos', version: 1 },
    { name: 'lifemgr-photo-list', version: 1 },
  ]);
  expect(res.total).toBeGreaterThan(0);
  expect(fake.stats().getAllCalls).toBe(0);
});

it('⚙️ measures localStorage per key and sorts the largest first', () => {
  localStorage.setItem('tiny', 'x');
  localStorage.setItem('big', 'y'.repeat(5000));
  const r = measureLocalStorage();
  expect(r.available).toBe(true);
  expect(r.count).toBe(2);
  expect(r.top[0].key).toBe('big');
  expect(r.total).toBeGreaterThanOrEqual(5000);
});

it('☁️ cloud sizes sample only a few photo/file rows, scale to exact counts, and read backup sizes from ids only', async () => {
  setAccountOwner('user-1');
  const ranges: [number, number][] = [];
  const selects: any[] = [];
  hoisted.from = () => {
    // route by store once eq('store', ...) is called
    let storeName = '';
    const pResult = { data: Array.from({ length: 8 }, (_, i) => ({ value: { id: String(i), data: 'x'.repeat(1000) } })), error: null, count: 100 };
    const q: any = {
      select: (cols: string, opts?: any) => { selects.push({ cols, opts }); return q; },
      eq: (k: string, v: any) => {
        if (k === 'store') {
          storeName = v;
          if (v === 'bak') return Promise.resolve({ data: [
            { id: 'bak-1700000000000-2048-pa' },
            { id: 'bak-1700000001000-1024--' },
            { id: 'snap-1700000002000-512' },
          ], error: null });
        }
        return q;
      },
      order: () => q,
      range: (a: number, b: number) => {
        ranges.push([a, b]);
        if (storeName === 'p') return Promise.resolve(pResult);
        return Promise.resolve({ data: [{ value: { id: 'a1', data: 'y'.repeat(2000) } }, { value: { id: 'a2', data: 'y'.repeat(2000) } }], error: null, count: 2 });
      },
      then: undefined as any,
    };
    return q;
  };

  const c = await measureCloud();
  expect(c.online).toBe(true);
  expect(ranges).toEqual([[0, 7], [0, 5]]); // at most 8 photos and 6 attachments fetched — never all full images
  expect(c.photos.count).toBe(100);
  expect(c.photos.estimated).toBe(true);
  const samplePhotoBytes = 8 * utf8Bytes(JSON.stringify({ id: '0', data: 'x'.repeat(1000) }));
  expect(c.photos.bytes).toBe(Math.round((samplePhotoBytes / 8) * 100));

  // attachments returned all 2 rows in the sample: exact size, not estimated
  expect(c.attachments.count).toBe(2);
  expect(c.attachments.estimated).toBe(false);
  expect(c.attachments.bytes).toBe(2 * utf8Bytes(JSON.stringify({ id: 'a1', data: 'y'.repeat(2000) })));

  expect(c.backups).toMatchObject({ count: 2, bytes: 2048 + 1024, withPhotos: 1, auto: 1 });
  expect(c.snapshots).toMatchObject({ count: 1, bytes: 512 });
  expect(selects.some((s) => s.opts?.count === 'exact')).toBe(true);
});

it('📴 when offline, cloud measurement skips network calls and reports online: false', async () => {
  setAccountOwner('user-1');
  setProp(navigator, 'onLine', false);
  let called = 0;
  hoisted.from = () => { called++; return makeQuery({ data: [] }); };
  const c = await measureCloud();
  expect(c.online).toBe(false);
  expect(called).toBe(0);
  expect(c.photos.error).toBeTruthy();
});

it('⚙️ Settings has a 💾 Storage tab (slug "storage", after Backup) and renders analytics even with no IndexedDB or storage.estimate', async () => {
  delete (globalThis as any).indexedDB;
  delete (navigator as any).storage;
  setProp(navigator, 'onLine', false);

  expect(slugify('💾 Storage')).toBe('storage');
  expect(INNER_TABS).toContainEqual(['set', 'x', 'Storage', 'storage']);
  const src = (await import('fs')).readFileSync('components/pages/settings.tsx', 'utf8');
  expect(src.includes(" Storage', <")).toBe(true);

  store.S = {
    prof: { name: 'Test' },
    me: {},
    word: Array.from({ length: 1200 }, (_, i) => ({ id: i, word: `w${i}`, meaning: 'm'.repeat(40) })),
  };
  const { Settings } = await import('@/components/pages/settings');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);

  // Deep link: ?tab=storage opens the Storage tab straight away
  history.replaceState(null, '', '/settings?tab=storage');
  await act(async () => { root.render(h(Settings)); });
  const buttons = [...el.querySelectorAll('button')].map((b) => b.textContent || '');
  const at = (x: string) => buttons.findIndex((t) => t.includes(x));
  expect(at('🗄️ Backup')).toBeGreaterThan(-1);
  expect(at('🗄️ Backup')).toBeLessThan(at('💾 Storage'));
  expect(at('💾 Storage')).toBeLessThan(at('🆕 Updates'));

  await act(async () => { await new Promise((r) => setTimeout(r, 30)); });
  expect(el.textContent).toContain('Storage on this device');
  expect(el.textContent).toContain('In your account');
  expect(el.textContent).toContain('App data by section');
  expect(el.textContent).toContain('Words / vocabulary');
  expect(el.textContent).toContain('1,200 items');
  expect(el.textContent).toContain('You’re offline right now');
  // absent browser APIs fall back cleanly, never crash
  expect(el.textContent).toContain('IndexedDB is not available in this browser');

  await act(async () => { root.unmount(); });
  el.remove();
});

it('💾 clicking the Storage tab from another tab shows local browser + cloud measurements and Refresh re-runs them', async () => {
  const fake = makeFakeIdb({
    'lifemgr-offline': { snap: [{ key: 'u1', value: { hello: 'world' } }], outbox: [{ key: 'o1', value: 'pending-photo' }] },
  });
  setProp(globalThis, 'indexedDB', fake.idb);
  setProp(navigator, 'storage', {
    estimate: async () => ({ usage: 5000000, quota: 100000000, usageDetails: { indexedDB: 3000000, caches: 2000000 } }),
    persisted: async () => true,
  });
  setAccountOwner('user-1');
  setProp(navigator, 'onLine', true);

  hoisted.from = () => {
    let storeName = '';
    const q: any = {
      select: () => q,
      eq: (k: string, v: any) => {
        if (k === 'store') {
          storeName = v;
          if (v === 'bak') return Promise.resolve({ data: [{ id: 'bak-1700000000000-4096--' }], error: null });
        }
        return q;
      },
      order: () => q,
      range: () => Promise.resolve({ data: [{ value: { data: 'z'.repeat(3000) } }], error: null, count: 4 }),
    };
    return q;
  };

  store.S = { prof: { theme: 'dark' }, word: [{ id: 1, word: 'namaste' }] };
  localStorage.setItem('lifemgr-test-pref', 'saved-setting');
  const { StorageSettings } = await import('@/components/StorageSettings');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(StorageSettings, { S: store.S })); });
  await act(async () => { await new Promise((r) => setTimeout(r, 50)); });

  expect(el.textContent).toContain('Offline data copy');
  expect(el.textContent).toContain('Offline uploads waiting');
  expect(el.textContent).toContain('4'); // 4 photos counted
  expect(el.textContent).toContain('≈'); // estimated from sample
  expect(el.textContent).toContain('Browser local storage');
  expect(el.textContent).toContain('Freeing up space');

  const refresh = [...el.querySelectorAll('button')].find((b) => b.textContent?.includes('Refresh')) as HTMLButtonElement;
  expect(refresh).toBeTruthy();
  await act(async () => { refresh.click(); await new Promise((r) => setTimeout(r, 50)); });
  expect(el.textContent).toContain('Checked at');

  await act(async () => { root.unmount(); });
  el.remove();
});
