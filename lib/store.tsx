'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { setCurrency, setDateFormat, setWeekStart, today } from './util';
import { setLang } from './i18n';
import { FIN_CATS_KEY, PROD_CATS_KEY, seedFinCats, seedProdCats, withCatIcons, withProdIcons } from './categories';
import { emailPhone, phoneEmail, supabase, supabaseConfigured } from './supabase';
import { Preloader } from '@/components/Preloader';

const withTodoStatus = (rows: any[]) => rows.map((r) => (r.status ? r : { ...r, status: r.done ? 'Completed' : 'Not started' }));
// activities and habits saved before they had a repeat: ticked days meant weekly, none meant every day
const withRepeat = (rows: any[]) => rows.map((r) => (r.rec ? r : { ...r, rec: [].concat(r.days || []).length ? 'Weekly' : 'Daily' }));
const REPEAT_KEYS = ['sch', 'schi', 'hab'];

// Data used to live in this browser (localStorage + IndexedDB); the first sign-in copies it up to Supabase once.
const LOCAL_KEY = 'lifemgr';
const MOVED_KEY = 'lifemgr-moved-to-supabase';
const SAVE_DELAY = 800;

const blank = () => ({ [FIN_CATS_KEY]: seedFinCats(), [PROD_CATS_KEY]: seedProdCats() });

/** Brings data saved by older versions of the app up to the current shape. */
function upgrade(raw: any) {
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
  // relationship sub-relations used to be text inside their category ("Parent › Mother", "🛒 Customer"): they become
  // categories of their own under it (a leading emoji becomes the icon), and contacts' relations follow the new names
  if (Array.isArray(raw.rcat) && raw.rcat.some((c: any) => Array.isArray(c.subs) && c.subs.length)) {
    const rows: any[] = [], moved: Record<string, string> = {};
    raw.rcat.forEach((c: any) => {
      const { subs, ...rest } = c;
      rows.push(rest);
      (Array.isArray(subs) ? subs : []).forEach((sub: any) => {
        let parent = rest, oldPath = String(rest.name), newPath = String(rest.name);
        String(sub).replace(/^\s*(?:↳|[→>])\s*/, '').split(/\s*›\s*/).filter(Boolean).forEach((part) => {
          const m = part.match(/^(\p{Extended_Pictographic}(?:\ufe0f|\u200d\p{Extended_Pictographic}|[\u{1F3FB}-\u{1F3FF}])*)\s*(.+)$/u);
          const name = (m ? m[2] : part).trim(), icon = m ? m[1].trim() : '';
          oldPath += ' › ' + part; newPath += ' › ' + name;
          let row = rows.find((r) => String(r.parent || '') === String(parent.id) && String(r.name).trim().toLowerCase() === name.toLowerCase());
          if (!row) { row = { id: nid++, name, icon, parent: String(parent.id), created: new Date().toISOString() }; rows.push(row); }
          if (oldPath !== newPath) moved[oldPath] = newPath;
          parent = row;
        });
      });
    });
    raw.rcat = rows;
    if (Object.keys(moved).length && Array.isArray(raw.con)) raw.con = raw.con.map((c: any) => (Array.isArray(c.rel) && c.rel.some((v: any) => moved[v]) ? { ...c, rel: c.rel.map((v: any) => moved[v] || v) } : c));
  }
  // relationship categories split into Personal and Professional: what was under "Professional" (Customer, Vendor, Team…)
  // becomes Professional main categories, and contacts get a side and keep professional relations apart (`prel`)
  if (Array.isArray(raw.rcat) && raw.rcat.some((r: any) => !r.parent && !r.side)) {
    const pro = raw.rcat.find((r: any) => !r.parent && String(r.name).trim().toLowerCase() === 'professional');
    raw.rcat = raw.rcat.filter((r: any) => r !== pro).map((r: any) => {
      if (pro && String(r.parent || '') === String(pro.id)) return { ...r, parent: '', side: 'Professional' };
      return r.parent || r.side ? r : { ...r, side: 'Personal' };
    });
  }
  if (Array.isArray(raw.con) && raw.con.some((c: any) => !c.side)) {
    raw.con = raw.con.map((c: any) => {
      if (c.side) return c;
      const all: string[] = (Array.isArray(c.rel) ? c.rel : []).map(String);
      const isPro = (v: string) => /^professional(\s*›|$)/i.test(v.trim());
      const rel = all.filter((v) => !isPro(v));
      const prel = [...new Set([...(Array.isArray(c.prel) ? c.prel : []), ...all.filter(isPro).map((v) => v.replace(/^professional\s*›?\s*/i, '')).filter(Boolean)])];
      const pro = ([] as any[]).concat(c.biz ?? []).filter(Boolean).length > 0 || all.some(isPro), personal = rel.length > 0 || !pro;
      return { ...c, rel, prel, side: pro && personal ? 'Both' : pro ? 'Professional' : 'Personal' };
    });
  }
  // a professional-only contact doesn't keep a personal relation (the form used to save one it had hidden)
  if (Array.isArray(raw.con) && raw.con.some((c: any) => c.side === 'Professional' && Array.isArray(c.rel) && c.rel.length))
    raw.con = raw.con.map((c: any) => (c.side === 'Professional' && Array.isArray(c.rel) && c.rel.length ? { ...c, rel: [] } : c));
  // backups became daily (kept 7 days) on 2026-10-30: a schedule saved before that switches to every day, once
  if (raw.bak && typeof raw.bak === 'object' && !raw.bak.daily7) raw.bak = { ...raw.bak, freq: 'daily', daily7: true };
  // logins got Related to on 2026-10-30: one in the Work category, or for a business or job, starts as Work
  if (Array.isArray(raw.pw) && raw.pw.some((r: any) => !r.share))
    raw.pw = raw.pw.map((r: any) => (r.share ? r : { ...r, share: r.pcat === 'Work' || /^(biz|wk):/.test(String(r.brand || '')) ? 'Work' : 'Personal' }));
  // Software's Downloaded became one tick per platform on 2026-10-30: one already downloaded starts ticked on each of its platforms
  if (Array.isArray(raw.sw) && raw.sw.some((s: any) => s.stock && s.dlm === undefined && s.dld === undefined))
    raw.sw = raw.sw.map((s: any) => (s.stock && s.dlm === undefined && s.dld === undefined ? { ...s, dlm: [].concat(s.plat || []).includes('Mobile application' as never), dld: [].concat(s.plat || []).includes('Desktop application' as never) } : s));
  REPEAT_KEYS.forEach((k) => { if (Array.isArray(raw[k])) raw[k] = withRepeat(raw[k]); });
  // workout plan / log: the old shared "sets × reps / duration" text becomes separate sets, reps and duration (or notes)
  ['wp', 'wl'].forEach((k) => {
    if (!Array.isArray(raw[k]) || !raw[k].some((r: any) => typeof r.det === 'string')) return;
    raw[k] = raw[k].map((r: any) => {
      if (typeof r.det !== 'string') return r;
      const { det, ...rest } = r;
      const t = det.trim(), out: any = { ...rest };
      const sr = t.match(/^(\d+)\s*(?:x|×|\*|sets?\s*(?:of)?)\s*(\d+)\s*(?:reps?)?$/i);
      const mins = t.match(/^(\d+(?:\.\d+)?)\s*(?:m|min|mins|minutes?)$/i);
      if (sr) { out.sets = +sr[1]; out.reps = +sr[2]; }
      else if (mins) { if (k === 'wp') out.dur = +mins[1]; else if (!out.min) out.min = +mins[1]; else out.notes = [t, out.notes].filter(Boolean).join(' · '); }
      else if (t) out.notes = [t, out.notes].filter(Boolean).join(' · ');
      return out;
    });
  });
  // skills: the old free-text "Course / certificate" links to the course of that name, or becomes the certificate
  if (Array.isArray(raw.sk) && raw.sk.some((r: any) => typeof r.course === 'string')) {
    const courses = Array.isArray(raw.crs) ? raw.crs : [];
    raw.sk = raw.sk.map((r: any) => {
      if (typeof r.course !== 'string') return r;
      const { course, ...rest } = r;
      const c = courses.find((x: any) => String(x.title || '').trim().toLowerCase() === course.trim().toLowerCase());
      return c ? { ...rest, from: [`crs:${c.id}`] } : course.trim() ? { ...rest, cert: rest.cert || course.trim() } : rest;
    });
  }
  if (Array.isArray(raw.sk) && raw.sk.some((r: any) => r.crs)) {
    raw.sk = raw.sk.map((r: any) => { if (!r.crs) return r; const { crs, ...rest } = r; return { ...rest, from: [...new Set([...[].concat(rest.from || []), `crs:${crs}`])] }; });
  }
  // schedule checklists were briefly kept in Notes: they're the Sub field now, and Notes is plain text again
  ['sch', 'schi'].forEach((k) => {
    if (Array.isArray(raw[k]) && raw[k].some((r: any) => Array.isArray(r.notes)))
      raw[k] = raw[k].map((r: any) => (Array.isArray(r.notes) ? { ...r, sub: r.notes, notes: '' } : r));
  });
  // old combined measurements (phy) become the yearly height and weekly weight logs: every weight, the latest height of each year
  if (Array.isArray(raw.phy) && raw.phy.length && !raw.ht && !raw.wt) {
    const byYear: Record<string, any> = {};
    raw.phy.forEach((x: any) => { const y = String(x.date || '').slice(0, 4); if (x.h && (!byYear[y] || x.date > byYear[y].date)) byYear[y] = x; });
    raw.ht = Object.values(byYear).map((x: any) => ({ id: x.id, date: x.date, h: x.h, created: x.created }));
    raw.wt = raw.phy.filter((x: any) => x.w).map((x: any) => ({ id: x.id, date: x.date, w: x.w, created: x.created }));
  }
  raw[FIN_CATS_KEY] = Array.isArray(raw[FIN_CATS_KEY]) ? withCatIcons(raw[FIN_CATS_KEY]) : seedFinCats();
  raw[PROD_CATS_KEY] = Array.isArray(raw[PROD_CATS_KEY]) ? withProdIcons(raw[PROD_CATS_KEY]) : seedProdCats();
  return raw;
}

// the signed-in user's id, for the rows written below (row-level security also checks it on the server)
let uid = '';
// the phone number they log in with: the profile's phone always matches it
let loginPhone = '';

type Ctx = {
  S: any;
  authReady: boolean;
  authenticated: boolean;
  /** '' when signed in, otherwise what went wrong */
  login: (phone: string, password: string) => Promise<string>;
  signup: (phone: string, password: string) => Promise<string>;
  logout: () => Promise<void>;
  /** set while changes haven't reached Supabase (they keep retrying) */
  saveError: string;
  /** the 10-digit number used to log in */
  loginPhone: string;
  add: (k: string, row: any) => void;
  del: (k: string, id: number) => void;
  patch: (k: string, id: number, changes: any) => void;
  setKey: (k: string, v: any) => void;
  replaceAll: (data: any) => void;
  list: (k: string) => any[];
};

const StoreCtx = createContext<Ctx>(null as any);
export const useStore = () => useContext(StoreCtx);

const authMessage = (msg: string) =>
  /invalid login credentials/i.test(msg) ? 'Phone number or password is incorrect.'
  : /already registered/i.test(msg) ? 'This phone number already has an account. Log in instead.'
  : /fetch/i.test(msg) ? 'Could not reach the server. Check your internet connection.'
  : msg;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [S, setS] = useState<any>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const dirty = useRef(new Set<string>()); // sections changed since the last save
  const latest = useRef<any>(null);
  const timer = useRef<any>(null);
  // undefined until Supabase has said who is signed in (null = nobody), so the first answer is never skipped
  const userRef = useRef<string | null | undefined>(undefined);

  /** Sends every changed section to Supabase; on failure they stay queued and are retried. True when all saved. */
  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    const keys = [...dirty.current];
    if (!keys.length || !uid) return true;
    dirty.current.clear();
    const s = latest.current || {};
    const now = new Date().toISOString();
    const up = keys.filter((k) => s[k] !== undefined).map((k) => ({ user_id: uid, key: k, value: s[k], updated_at: now }));
    const gone = keys.filter((k) => s[k] === undefined);
    try {
      if (up.length) { const { error } = await supabase.from('user_data').upsert(up); if (error) throw error; }
      if (gone.length) { const { error } = await supabase.from('user_data').delete().eq('user_id', uid).in('key', gone); if (error) throw error; }
      if (!dirty.current.size) setSaveError('');
      return true;
    } catch (err) {
      console.error('Could not save to Supabase.', err);
      keys.forEach((k) => dirty.current.add(k));
      setSaveError('Changes not saved yet: retrying…');
      timer.current = setTimeout(flush, 5000);
      return false;
    }
  }, []);

  const load = useCallback(async (id: string) => {
    try {
      setLoadError('');
      setS(null);
      const { data, error } = await supabase.from('user_data').select('key, value');
      if (error) { console.error('Could not load from Supabase.', error); setLoadError('Could not load your data. Check your internet connection.'); return; }
      if (userRef.current !== id) return; // signed out (or in as someone else) meanwhile
      let raw: any = Object.fromEntries(data.map((r) => [r.key, r.value]));
      const saved = Object.fromEntries(data.map((r) => [r.key, JSON.stringify(r.value)]));
      const moving = !data.length && (await localData());
      if (moving) {
        try { await moveLocalFiles(); } catch (err) { console.error('Could not copy photos to Supabase.', err); setLoadError('Could not copy this browser’s photos to your account. Try again.'); return; }
        raw = moving;
      }
      const s = upgrade(raw);
      if (loginPhone && (s.me?.phone !== loginPhone || s.me?.cc !== '+91')) s.me = { ...(s.me || {}), phone: loginPhone, cc: '+91' };
      // sections the upgrade changed (or that are new, like the starter categories) are saved back
      Object.keys(s).forEach((k) => { if (JSON.stringify(s[k]) !== saved[k]) dirty.current.add(k); });
      latest.current = s;
      if (moving) {
        if (!(await flush())) { setLoadError('Could not copy this browser’s data to your account. Try again.'); return; }
        try { localStorage.setItem(MOVED_KEY, id); } catch {}
      } else timer.current = setTimeout(flush, SAVE_DELAY);
      setS(s);
      setAuthenticated(true);
    } catch (err) {
      console.error('Could not load from Supabase.', err);
      setLoadError('Could not load your data. Check your internet connection.');
    }
  }, [flush]);

  useEffect(() => {
    if (!supabaseConfigured) {
      setLoadError('Supabase is not set up: add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local.');
      setAuthReady(true);
      return;
    }
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const id = session?.user.id || null;
      if (id === userRef.current) { setAuthReady(true); return; } // token refreshes etc.
      userRef.current = id;
      uid = id || '';
      loginPhone = emailPhone(session?.user.email);
      dirty.current.clear();
      setSaveError('');
      if (id) {
        // Supabase asks not to await its own calls inside this callback
        setTimeout(() => load(id).finally(() => setAuthReady(true)), 0);
      } else {
        setAuthenticated(false);
        setS(blank());
        setAuthReady(true);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [load]);

  // save straight away when the tab is hidden or closed
  useEffect(() => {
    const now = () => { if (document.visibilityState === 'hidden') flush(); };
    document.addEventListener('visibilitychange', now);
    window.addEventListener('pagehide', flush);
    return () => { document.removeEventListener('visibilitychange', now); window.removeEventListener('pagehide', flush); };
  }, [flush]);

  const login = useCallback(async (phone: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email: phoneEmail(phone), password });
    return error ? authMessage(error.message) : '';
  }, []);
  const signup = useCallback(async (phone: string, password: string) => {
    const { data, error } = await supabase.auth.signUp({ email: phoneEmail(phone), password });
    if (error) return authMessage(error.message);
    if (!data.session) return 'Account created, but Supabase is waiting for an email confirmation. Turn off “Confirm email” in Supabase › Authentication › Sign In / Providers › Email, then log in.';
    return '';
  }, []);
  const logout = useCallback(async () => {
    await flush();
    await supabase.auth.signOut();
  }, [flush]);

  const commit = useCallback((fn: (s: any) => any) => {
    if (!uid) return;
    setS((prev: any) => {
      const next = fn(prev);
      new Set([...Object.keys(prev), ...Object.keys(next)]).forEach((k) => { if (prev[k] !== next[k]) dirty.current.add(k); });
      latest.current = next;
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, SAVE_DELAY);
      return next;
    });
  }, [flush]);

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

  if (loadError) {
    return (
      <main className="login-wrap">
        <section className="card login-card">
          <p role="alert" style={{ color: 'var(--rd)' }}>{loadError}</p>
          {supabaseConfigured ? <button className="btn" onClick={() => userRef.current && load(userRef.current)}>Try again</button> : null}
          {supabaseConfigured ? <button className="btn" style={{ marginLeft: 8 }} onClick={() => supabase.auth.signOut()}>Log out</button> : null}
        </section>
      </main>
    );
  }
  if (!S) return <Preloader />;
  setCurrency(S.prof && S.prof.cur);
  setLang(S.prof && S.prof.appLang);
  setDateFormat(S.prof && S.prof.dfmt, S.prof && S.prof.tfmt);
  setWeekStart(S.prof && S.prof.wstart);
  const list = (k: string) => S[k] || [];
  return (
    <StoreCtx.Provider value={{ S, authReady, authenticated, login, signup, logout, saveError, loginPhone, add, del, patch, setKey, replaceAll, list }}>
      {children}
    </StoreCtx.Provider>
  );
}

/* ---------- Photos and attachments (data URLs) live in the user_files table ---------- */

const PAGE = 500;

function files(store: 'p' | 'att' | 'bak') {
  return {
    all: async () => {
      const out: any[] = [];
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await supabase.from('user_files').select('value').eq('store', store).order('id').range(from, from + PAGE - 1);
        if (error) throw error;
        out.push(...data.map((r) => r.value));
        if (data.length < PAGE) return out;
      }
    },
    /** the items whose `field` is `value` (e.g. the photos in one album) */
    where: async (field: string, value: string) => {
      const { data, error } = await supabase.from('user_files').select('value').eq('store', store).eq(`value->>${field}`, value);
      if (error) throw error;
      return data.map((r) => r.value);
    },
    get: async (id: string | number) => {
      const { data, error } = await supabase.from('user_files').select('value').eq('store', store).eq('id', String(id)).maybeSingle();
      if (error) throw error;
      return data ? data.value : undefined;
    },
    put: async (x: any) => {
      const { error } = await supabase.from('user_files').upsert({ user_id: uid, store, id: String(x.id), value: x, updated_at: new Date().toISOString() });
      if (error) throw error;
    },
    remove: async (id: string | number) => {
      const { error } = await supabase.from('user_files').delete().eq('store', store).eq('id', String(id));
      if (error) throw error;
    },
    clear: async () => {
      const { error } = await supabase.from('user_files').delete().eq('store', store);
      if (error) throw error;
    },
  };
}

export const photoDB = files('p');

/** Attachments: { id, name, type, data (data URL) }. Rows keep only { id, name, type }. */
export const attDB = files('att');

/** Backups (Settings › Backups): { id, at, size, photos, data } where data is an export file's contents. */
export const backupDB = {
  ...files('bak'),
  /** newest first, without their (large) contents */
  list: async (): Promise<{ id: string; at: string; size: number; photos: boolean; auto: boolean }[]> => {
    const { data, error } = await supabase.from('user_files').select('id, at:value->>at, size:value->size, photos:value->photos, auto:value->auto').eq('store', 'bak');
    if (error) throw error;
    return (data as any[]).map((r) => ({ id: r.id, at: r.at, size: +r.size || 0, photos: !!r.photos, auto: !!r.auto })).sort((a, b) => b.at.localeCompare(a.at));
  },
};

/* ---------- One-time move of data saved in this browser by earlier versions ---------- */

const localData = async () => {
  try {
    if (localStorage.getItem(MOVED_KEY)) return null;
    const raw = JSON.parse(localStorage.getItem(LOCAL_KEY) || 'null');
    return raw && typeof raw === 'object' && Object.keys(raw).length ? raw : null;
  } catch {
    return null;
  }
};

const openLocal = (): Promise<IDBDatabase | null> =>
  new Promise((res) => {
    if (typeof indexedDB === 'undefined') return res(null);
    const r = indexedDB.open('lifemgr-photos', 2);
    r.onupgradeneeded = () => {
      if (!r.result.objectStoreNames.contains('p')) r.result.createObjectStore('p', { keyPath: 'id' });
      if (!r.result.objectStoreNames.contains('att')) r.result.createObjectStore('att', { keyPath: 'id' });
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => res(null);
  });

const readLocal = (d: IDBDatabase, store: string) =>
  new Promise<any[]>((res, rej) => {
    const q = d.transaction(store, 'readonly').objectStore(store).getAll();
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error);
  });

async function moveLocalFiles() {
  const d = await openLocal();
  if (!d) return;
  for (const [store, db] of [['p', photoDB], ['att', attDB]] as const) {
    for (const x of await readLocal(d, store)) await db.put(x);
  }
  d.close();
}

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

/**
 * Keep a copy of a row's photo in the Photos tab, in `album`. The same picture is added once: per `link` (e.g. one
 * contact, `{ con: id }`) when given, otherwise once in the whole album. A link photo is kept as a link.
 * Never throws: the row is saved either way, the gallery copy is a convenience. False when the copy failed.
 */
let lastPhotoId = 0;
// `origin`: where the copy came from (e.g. { from: 'sch', fromId }), shown in Photos as "From / used in"; unlike `link` it
// doesn't tell copies apart, so copies made before it existed aren't made again
export async function photoToAlbum(p: any, album: string, caption: string, tags: string[], link: Record<string, any> = {}, known?: any[], origin: Record<string, any> = {}): Promise<boolean> {
  if (!p) return true;
  try {
    // `known`: the album's photos, when copying many at once (it's kept up to date here, so it's fetched only once)
    const inAlbum = known || (await photoDB.where('album', album));
    const same = inAlbum.filter((x: any) => Object.entries(link).every(([k, v]) => x[k] === v));
    // ids are times; two copies in the same millisecond still get different ones
    lastPhotoId = Math.max(Date.now(), lastPhotoId + 1);
    const base = { id: lastPhotoId, date: today(), album, caption, tags: tags.filter(Boolean), ...origin, ...link };
    if (p.url) {
      if (!same.some((x: any) => x.url === p.url)) { const x = { ...base, url: p.url }; await photoDB.put(x); known?.push(x); }
      return true;
    }
    const a = await attDB.get(p.id);
    if (!a?.data || same.some((x: any) => x.data === a.data)) return true;
    const blob = await (await fetch(a.data)).blob();
    const { th } = await shrinkImage(new File([blob], p.name || 'photo.jpg', { type: blob.type }));
    const x = { ...base, data: a.data, th };
    await photoDB.put(x);
    known?.push(x);
    return true;
  } catch (err) {
    console.error('Could not copy the photo to Photos.', err);
    return false;
  }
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
          // a PNG (e.g. a cut-out with its background removed) stays a PNG so its transparency survives
          return file.type === 'image/png' ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.82);
        };
        res({ data: make(1280), th: make(320) });
      };
      im.src = r.result as string;
    };
    r.readAsDataURL(file);
  });
