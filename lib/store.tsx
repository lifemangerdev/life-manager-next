'use client';
import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from 'react';
import { setCurrency, setDateFormat } from './util';
import { setLang } from './i18n';
import { FIN_CATS_KEY, PROD_CATS_KEY, seedFinCats, seedProdCats, withCatIcons, withProdIcons } from './categories';
import { isValidLogin } from './auth';

const withTodoStatus = (rows: any[]) => rows.map((r) => (r.status ? r : { ...r, status: r.done ? 'Completed' : 'Not started' }));
// activities and habits saved before they had a repeat: ticked days meant weekly, none meant every day
const withRepeat = (rows: any[]) => rows.map((r) => (r.rec ? r : { ...r, rec: [].concat(r.days || []).length ? 'Weekly' : 'Daily' }));
const REPEAT_KEYS = ['sch', 'schi', 'hab'];

const KEY = 'lifemgr';
const AUTH_KEY = 'lifemgr-authenticated';

type Ctx = {
  S: any;
  authReady: boolean;
  authenticated: boolean;
  login: (phone: string, password: string) => Promise<boolean>;
  logout: () => void;
  add: (k: string, row: any) => void;
  del: (k: string, id: number) => void;
  patch: (k: string, id: number, changes: any) => void;
  setKey: (k: string, v: any) => void;
  replaceAll: (data: any) => void;
  list: (k: string) => any[];
};

const StoreCtx = createContext<Ctx>(null as any);
export const useStore = () => useContext(StoreCtx);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [S, setS] = useState<any>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    try {
      setAuthenticated(localStorage.getItem(AUTH_KEY) === '1');
      const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
      // Migrate profile details that used to live inside Settings
      if (!raw.me && raw.prof && (raw.prof.name || raw.prof.email || raw.prof.phone)) {
        raw.me = { name: raw.prof.name, email: raw.prof.email, phone: raw.prof.phone, cc: raw.prof.cc };
      }
      // Finance categories start from the built-in list until the user edits them
      // Todo used a done checkbox before it had a status
      if (Array.isArray(raw.todo)) raw.todo = withTodoStatus(raw.todo);
      // sub-tasks and sub-habits used to be plain text inside their parent: they become full tasks / habits with a parent
      let nid = Date.now();
      if (Array.isArray(raw.todo) && raw.todo.some((t: any) => Array.isArray(t.subtasks) && t.subtasks.length)) {
        raw.todo = raw.todo.flatMap((t: any) => {
          const kids = (Array.isArray(t.subtasks) ? t.subtasks : []).map((x: any) => ({
            id: nid++, text: x.text, parent: String(t.id), status: x.done ? 'Completed' : 'Not started', cat: t.cat, created: t.created || new Date().toISOString(),
          }));
          const { subtasks, ...rest } = t;
          return [rest, ...kids];
        });
      }
      if (Array.isArray(raw.hab) && raw.hab.some((h: any) => Array.isArray(h.subHabits) && h.subHabits.length)) {
        raw.hab = raw.hab.flatMap((h: any) => {
          const kids = (Array.isArray(h.subHabits) ? h.subHabits : []).map((x: any) => ({
            id: nid++, name: x.name, parent: String(h.id), log: x.log || {}, rec: h.rec || 'Daily', days: h.days || [], start: h.start || '', cat: h.cat || '', created: x.created || h.created || new Date().toISOString(),
          }));
          const { subHabits, ...rest } = h;
          return [rest, ...kids];
        });
      }
      REPEAT_KEYS.forEach((k) => { if (Array.isArray(raw[k])) raw[k] = withRepeat(raw[k]); });
      // old combined measurements (phy) become the yearly height and weekly weight logs: every weight, the latest height of each year
      if (Array.isArray(raw.phy) && raw.phy.length && !raw.ht && !raw.wt) {
        const byYear: Record<string, any> = {};
        raw.phy.forEach((x: any) => { const y = String(x.date || '').slice(0, 4); if (x.h && (!byYear[y] || x.date > byYear[y].date)) byYear[y] = x; });
        raw.ht = Object.values(byYear).map((x: any) => ({ id: x.id, date: x.date, h: x.h, created: x.created }));
        raw.wt = raw.phy.filter((x: any) => x.w).map((x: any) => ({ id: x.id, date: x.date, w: x.w, created: x.created }));
      }
      raw[FIN_CATS_KEY] = Array.isArray(raw[FIN_CATS_KEY]) ? withCatIcons(raw[FIN_CATS_KEY]) : seedFinCats();
      raw[PROD_CATS_KEY] = Array.isArray(raw[PROD_CATS_KEY]) ? withProdIcons(raw[PROD_CATS_KEY]) : seedProdCats();
      setS(raw);
    } catch {
      setS({ [FIN_CATS_KEY]: seedFinCats(), [PROD_CATS_KEY]: seedProdCats() });
    } finally {
      setAuthReady(true);
    }
  }, []);

  const login = useCallback(async (phone: string, password: string) => {
    if (!(await isValidLogin(phone, password))) return false;
    localStorage.setItem(AUTH_KEY, '1');
    setAuthenticated(true);
    return true;
  }, []);
  const logout = useCallback(() => {
    localStorage.removeItem(AUTH_KEY);
    setAuthenticated(false);
  }, []);

  const commit = useCallback((fn: (s: any) => any) => {
    setS((prev: any) => {
      const next = fn(prev);
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const add = useCallback((k: string, row: any) => commit((s) => ({ ...s, [k]: [...(s[k] || []), row] })), [commit]);
  const del = useCallback(
    (k: string, id: number) => commit((s) => ({ ...s, [k]: (s[k] || []).filter((r: any) => r.id !== id) })),
    [commit]
  );
  const patch = useCallback(
    (k: string, id: number, changes: any) =>
      commit((s) => ({ ...s, [k]: (s[k] || []).map((r: any) => (r.id === id ? { ...r, ...changes } : r)) })),
    [commit]
  );
  const setKey = useCallback((k: string, v: any) => commit((s) => ({ ...s, [k]: v })), [commit]);
  const replaceAll = useCallback((data: any) => commit(() => ({
        ...data,
        ...(Array.isArray(data.todo) ? { todo: withTodoStatus(data.todo) } : {}),
        ...Object.fromEntries(REPEAT_KEYS.filter((k) => Array.isArray(data[k])).map((k) => [k, withRepeat(data[k])])),
        [FIN_CATS_KEY]: Array.isArray(data[FIN_CATS_KEY]) ? withCatIcons(data[FIN_CATS_KEY]) : seedFinCats(),
        [PROD_CATS_KEY]: Array.isArray(data[PROD_CATS_KEY]) ? withProdIcons(data[PROD_CATS_KEY]) : seedProdCats(),
      })), [commit]);

  if (!S) return null;
  setCurrency(S.prof && S.prof.cur);
  setLang(S.prof && S.prof.appLang);
  setDateFormat(S.prof && S.prof.dfmt, S.prof && S.prof.tfmt);
  const list = (k: string) => S[k] || [];
  return <StoreCtx.Provider value={{ S, authReady, authenticated, login, logout, add, del, patch, setKey, replaceAll, list }}>{children}</StoreCtx.Provider>;
}

/* ---------- Photos and expense attachments live in IndexedDB (they are too big for localStorage) ---------- */

const idb = (): Promise<IDBDatabase> =>
  new Promise((res, rej) => {
    const r = indexedDB.open('lifemgr-photos', 2);
    r.onupgradeneeded = () => {
      if (!r.result.objectStoreNames.contains('p')) r.result.createObjectStore('p', { keyPath: 'id' });
      if (!r.result.objectStoreNames.contains('att')) r.result.createObjectStore('att', { keyPath: 'id' });
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest | void, store = 'p'): Promise<T> {
  const d = await idb();
  return new Promise((res, rej) => {
    const t = d.transaction(store, mode);
    const q = fn(t.objectStore(store));
    t.oncomplete = () => res((q ? (q as IDBRequest).result : undefined) as T);
    t.onerror = () => rej(t.error);
  });
}

export const photoDB = {
  all: () => tx<any[]>('readonly', (s) => s.getAll()),
  put: (x: any) => tx<void>('readwrite', (s) => s.put(x)),
  remove: (id: number) => tx<void>('readwrite', (s) => s.delete(id)),
  clear: () => tx<void>('readwrite', (s) => s.clear()),
};

/** Attachments: { id, name, type, data (data URL) }. Rows keep only { id, name, type }. */
export const attDB = {
  all: () => tx<any[]>('readonly', (s) => s.getAll(), 'att'),
  get: (id: string) => tx<any>('readonly', (s) => s.get(id), 'att'),
  put: (x: any) => tx<void>('readwrite', (s) => s.put(x), 'att'),
  remove: (id: string) => tx<void>('readwrite', (s) => s.delete(id), 'att'),
  clear: () => tx<void>('readwrite', (s) => s.clear(), 'att'),
};

export function usePhotos() {
  const [photos, setPhotos] = useState<any[] | null>(null);
  const load = useCallback(async () => {
    try {
      setPhotos(await photoDB.all());
    } catch {
      setPhotos([]);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  return { photos, reload: load };
}

/** Resize an image file into a full-size (1280px) and thumbnail (320px) JPEG data URL. */
export const shrinkImage = (file: File) =>
  new Promise<{ data: string; th: string }>((res, rej) => {
    const r = new FileReader();
    r.onerror = rej;
    r.onload = () => {
      const im = new Image();
      im.onerror = rej;
      im.onload = () => {
        const make = (max: number) => {
          const k = Math.min(1, max / Math.max(im.width, im.height));
          const c = document.createElement('canvas');
          c.width = Math.round(im.width * k);
          c.height = Math.round(im.height * k);
          c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height);
          return c.toDataURL('image/jpeg', 0.82);
        };
        res({ data: make(1280), th: make(320) });
      };
      im.src = r.result as string;
    };
    r.readAsDataURL(file);
  });
