'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { isEditLocked, requireEditing } from './editLock';
import { Base, saveSection, SectionDb } from './sync';
import { withFinishDate } from './resources';
import { withDebtBalances } from './debts';
import { setCurrency, setDateFormat, setWeekStart, today } from './util';
import { setLang } from './i18n';
import { isWordDocument, syncDocWord } from './docWord';
import { syncWordBudget } from './wordBudget';
import { withSubjects } from './wordsubjects';
import { withBudgetPriceHistory, withInitialBudgetPriceHistory } from './budgetPriceHistory';
import { FIN_CATS_KEY, PROD_CATS_KEY, seedFinCats, seedProdCats, withCatIcons, withProdIcons } from './categories';
import { createVault, hasPlain, isSealed, mapSections, openRows, rewrapVault, SEALED, sealRows, unlockVault, VaultMeta } from './vault';
import { REPEAT_KEYS, upgrade, withRepeat, withTodoStatus } from './upgrade';
import { emailPhone, isRealEmail, loginEmail, phoneEmail, supabase, supabaseConfigured } from './supabase';
import { Preloader } from '@/components/Preloader';
import { checkRestricted, doneFile, dropSnapshot, isOffline, isRestricted, lastUser, pendingFile, pendingFiles, queueFile, readSnapshot, rememberUser, storedUserId, writeSnapshot } from './offline';
import { relatedChanges, restoreRelated } from './recovery';
import { captureAccount, setAccountOwner } from './accountSession';
import { url as sbUrl, key as sbKey } from './supabase';


// Data used to live in this browser (localStorage + IndexedDB); the first sign-in copies it up to Supabase once.
const LOCAL_KEY = 'lifemgr';
const MOVED_KEY = 'lifemgr-moved-to-supabase';
const SAVE_DELAY = 800;
const PULL_EVERY = 30000; // how often an open app checks for changes from other devices (a save elsewhere also says so at once, below)
const OFFLINE_MSG_NET = '📴 Offline: your changes are kept on this device and will sync when you’re back online.';
const PAUSED_MSG = '⛔ Supabase has paused your account’s server (its free monthly bandwidth is used up). You’re working from this device’s copy: changes are kept here and sent once it’s back.';
// a paused Supabase project works like being offline, with its own message
const offlineMsg = () => (isRestricted() ? PAUSED_MSG : OFFLINE_MSG_NET);

const blank = () => ({ [FIN_CATS_KEY]: seedFinCats(), [PROD_CATS_KEY]: seedProdCats() });


// the signed-in user's id, for the rows written below (row-level security also checks it on the server)
let uid = '';
import { savePhotoList, savedPhotoList } from './photocache';
// the phone number they log in with: the profile's phone always matches it
let loginPhone = '';

type Ctx = {
  S: any;
  authReady: boolean;
  authenticated: boolean;
  /** '' when signed in, otherwise what went wrong */
  /** a 10-digit phone number or an email */
  login: (id: string, password: string) => Promise<string>;
  signup: (id: string, password: string) => Promise<string>;
  /** ✉️ an email account: a link to set a new password; '' when sent, else what went wrong */
  resetPassword?: (email: string) => Promise<string>;
  /** 🔑 opened from a password-reset link: set the new password ('' when done) */
  recovering?: boolean;
  setNewPassword?: (password: string) => Promise<string>;
  logout: () => Promise<void>;
  syncedAt: string;
  /** set while changes haven't reached Supabase (they keep retrying) */
  saveError: string;
  saveStatus?: 'saved' | 'saving' | 'offline' | 'error';
  retrySync?: () => Promise<boolean>;
  restoreDeleted?: (id: string) => void;
  transaction?: (action: () => void) => void;
  purgeDeleted?: (id: string) => void;
  /** the 10-digit number used to log in */
  loginPhone: string;
  add: (k: string, row: any) => void;
  del: (k: string, id: number) => void;
  patch: (k: string, id: number, changes: any) => void;
  setKey: (k: string, v: any) => void;
  recordBackupStatus: (status: { last?: string; err: string }) => void;
  patchProfile: (changes: Record<string, unknown>) => void;
  replaceAll: (data: any) => void;
  /** ↶ what the last change you made was ('' when there's nothing to undo), and undoing it */
  undoLabel?: string;
  undo?: () => void;
  /** 🔐 'off' until a passphrase is set; 'locked': passwords and ID numbers are still encrypted here; 'open': readable */
  vault: 'off' | 'locked' | 'open';
  /** turns encryption on and saves it; gives back the recovery code */
  vaultSetup: (passphrase: string) => Promise<string>;
  /** true when the passphrase or recovery code was right */
  vaultUnlock: (secret: string) => Promise<boolean>;
  vaultLock: () => Promise<void>;
  vaultChange: (passphrase: string) => Promise<void>;
  list: (k: string) => any[];
  /** 💼 Work access: someone else's view, where nothing can be changed */
  readOnly?: boolean;
};

// the key to passwords and ID numbers: only ever in memory, gone on reload or log out
let vaultKey: CryptoKey | null = null;
/** A copy of the data safe to store (backups, exports): encrypted fields sealed. Refuses while locked with unsealed values. */
export async function sealForStorage(s: any) {
  if (!s?.vault) return s;
  if (vaultKey) { const key = vaultKey; return mapSections(s, (k, rows) => sealRows(key, k, rows)); }
  if ([...Object.keys(SEALED), '_trash'].some((k) => hasPlain(k, s[k]))) throw new Error('Unlock your encrypted data first.');
  return s;
}

/** New passwords; the same limit belongs in Supabase › Authentication, which is what really enforces it. */
export const MIN_PASSWORD = 10;
export const StoreCtx = createContext<Ctx>(null as any);
export const useStore = () => useContext(StoreCtx);
/** when you last clicked or pressed a key: a change soon after is yours (and can be undone) */
let lastInput = 0;

const authMessage = (msg: string, email = false) =>
  /invalid login credentials/i.test(msg) ? `${email ? 'Email' : 'Phone number'} or password is incorrect.`
  : /already registered/i.test(msg) ? `This ${email ? 'email' : 'phone number'} already has an account. Log in instead.`
  : /rate limit|too many/i.test(msg) ? 'Too many tries just now. Wait a few minutes and try again.'
  : /fetch/i.test(msg) ? 'Could not reach the server. Check your internet connection.'
  : msg;

/** Tabs of this app in the same browser tell each other when they've saved, so they update at once. */
let tabsCh: BroadcastChannel | null | undefined;
const tabsChannel = () => {
  if (tabsCh !== undefined) return tabsCh;
  try { tabsCh = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('lifemgr-sync') : null; } catch { tabsCh = null; }
  return tabsCh;
};
/**
 * Your other devices hear "saved" through a Supabase broadcast on your own channel, a few bytes, and then fetch what
 * changed. (Listening to the table itself made Supabase stream every changed row, a whole 8 MB words list on each save.)
 */
let liveCh: any = null;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [S, setS] = useState<any>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [syncedAt, setSyncedAt] = useState('');
  const [saving, setSaving] = useState(false);
  const [vaultOpen, setVaultOpen] = useState(false);
  const dirty = useRef(new Set<string>()); // sections changed since the last save
  const latest = useRef<any>(null);
  const timer = useRef<any>(null);
  // undefined until Supabase has said who is signed in (null = nobody), so the first answer is never skipped
  const userRef = useRef<string | null | undefined>(undefined);

  // what each section was when last read or saved here, so a save can tell if it's changed elsewhere
  const bases = useRef(new Map<string, Base>());
  const refreshSyncedAt = () => {
    const newest = [...bases.current.values()].map((base) => base.at).filter(Boolean).sort().at(-1) || '';
    setSyncedAt(newest);
  };
  const flushing = useRef<Promise<boolean> | null>(null);
  // the sections being sent right now: a check for changes leaves only these alone (not every section)
  const sendingNow = useRef(new Set<string>());
  const sectionDb = useCallback((owner: string, assert: () => void): SectionDb => ({
    update: async (key, value, at) => {
      assert();
      const now = new Date().toISOString();
      const { data, error } = await supabase.from('user_data').update({ value, updated_at: now }).eq('user_id', owner).eq('key', key).eq('updated_at', at).select('updated_at');
      assert();
      if (error) throw error;
      return data?.[0]?.updated_at ?? null;
    },
    insert: async (key, value) => {
      assert();
      const now = new Date().toISOString();
      const { data, error } = await supabase.from('user_data').upsert({ user_id: owner, key, value, updated_at: now }, { onConflict: 'user_id,key', ignoreDuplicates: true }).select('updated_at');
      assert();
      if (error) throw error;
      return data?.[0]?.updated_at ?? null;
    },
    fetch: async (key) => {
      assert();
      const { data, error } = await supabase.from('user_data').select('value, updated_at').eq('user_id', owner).eq('key', key).maybeSingle();
      assert();
      if (error) throw error;
      return data ? { value: data.value, at: data.updated_at } : null;
    },
  }), []);
  /** 📴 Keeps a copy on this device (lib/offline): the data, what each section was when last saved, and what isn't saved yet. */
  const persistT = useRef<any>(null);
  const persist = useCallback(() => {
    clearTimeout(persistT.current);
    persistT.current = setTimeout(async () => {
      const account = captureAccount();
      const id = account.id, s = latest.current;
      if (!id || !s) return;
      try {
        // passwords and ID numbers only ever stored encrypted (locked with readable values: skipped until unlocked)
        const S = await sealForStorage(s);
        const baseVals = await sealForStorage({ ...Object.fromEntries([...bases.current].map(([k, b]) => [k, b.value])), vault: s.vault });
        if (!account.current()) return;
        await writeSnapshot(id, { S, bases: [...bases.current].map(([k, b]) => [k, { value: baseVals[k], at: b.at }]), dirty: [...new Set([...dirty.current, ...sendingNow.current])], at: new Date().toISOString() });
      } catch { if (account.current()) setSaveError('Could not save a device copy. Keep the app open and check device storage before going offline.'); }
    }, 400);
  }, []);
  const showSection = useCallback((k: string, value: any) => {
    latest.current = { ...latest.current, [k]: value };
    setS((prev: any) => (prev ? { ...prev, [k]: value } : prev));
    persist();
  }, [persist]);

  /** Sends every changed section to Supabase; on failure they stay queued and are retried. True when all saved. */
  const flush = useCallback(async (): Promise<boolean> => {
    const account = captureAccount();
    const originalDirty = dirty.current;
    clearTimeout(timer.current);
    // one save at a time: anything changed meanwhile goes straight after
    if (flushing.current) { const ok = await flushing.current; if (!account.current()) return false; return ok && dirty.current.size ? flush() : ok; }
    const run = (async () => {
      const keys = [...dirty.current];
      if (!keys.length || !uid) return true;
      setSaving(true);
      const db = sectionDb(account.id, account.assert);
      dirty.current.clear();
      const s = latest.current || {};
      // with encryption on, nothing readable leaves this device: values that can't be sealed yet (locked) wait for the unlock
      const key = vaultKey, held = s.vault && !key ? keys.filter((k) => hasPlain(k, s[k])) : [];
      held.forEach((k) => dirty.current.add(k));
      const sending = keys.filter((k) => !held.includes(k));
      const gone = sending.filter((k) => s[k] === undefined);
      sendingNow.current = new Set(sending);
      const failed = new Set<string>();
      const saveOne = async (k: string) => {
        try {
          const next = await saveSection(db, k, bases.current.get(k), {
            current: () => { account.assert(); return latest.current?.[k]; },
            apply: (merged) => { account.assert(); showSection(k, merged); },
            seal: async (v) => (latest.current?.vault && vaultKey ? sealRows(vaultKey, k, v) : v),
            open: async (v) => (vaultKey ? openRows(vaultKey, k, v) : v),
          });
          if (!account.current()) return;
          bases.current.set(k, next);
          refreshSyncedAt();
        } catch (err) {
          console.error('Could not save to Supabase.', k, err);
          failed.add(k);
        }
      };
      // the encryption details go first: sealed values must never reach the server without them
      if (sending.includes('vault') && s.vault !== undefined) await saveOne('vault');
      await Promise.all(sending.filter((k) => k !== 'vault' && s[k] !== undefined).map(saveOne));
      if (!account.current()) return false;
      if (gone.length) {
        const { error } = await supabase.from('user_data').delete().eq('user_id', account.id).in('key', gone);
        if (!account.current()) return false;
        if (error) gone.forEach((k) => failed.add(k)); else gone.forEach((k) => bases.current.delete(k));
      }
      persist();
      if (failed.size) {
        failed.forEach((k) => dirty.current.add(k));
        persist();
        setSaveError(isOffline() ? offlineMsg() : 'Changes not saved yet: retrying…');
        timer.current = setTimeout(flush, 5000);
        return false;
      }
      if (!dirty.current.size || held.length === dirty.current.size) {
        const pending = await pendingFiles();
        if (!account.current()) return false;
        setSaveError(pending.some((p) => p.uid === account.id) ? 'Files are waiting to sync. Keep the app open and retry.' : held.length ? 'Unlock the vault to finish saving protected fields.' : '');
      }
      return true;
    })();
    flushing.current = run;
    try { return await run; } finally {
      if (account.current() && dirty.current === originalDirty) {
      flushing.current = null; sendingNow.current = new Set();
      setSaving(dirty.current.size > 0);
      // other tabs of this app in this browser check straight away (other devices hear through Supabase)
      try { tabsChannel()?.postMessage('saved'); } catch {}
      try { liveCh?.send({ type: 'broadcast', event: 'saved', payload: {} }); } catch {}
      }
    }
  }, [sectionDb, showSection, persist]);

  /** Picks up what's been saved elsewhere, so this tab doesn't keep working from an old copy. */
  const pull = useCallback(async () => {
    if (!uid || !latest.current) return;
    const account = captureAccount();
    // ⛔ paused: ask again now and then; once Supabase is back, changes made meanwhile go up (signing in again first when
    // the login lapsed meanwhile: the copy here, changes and all, is kept for it)
    if (isRestricted()) {
      if (await checkRestricted(sbUrl, sbKey)) return;
      const { data } = await supabase.auth.getSession();
      if (!account.current()) return;
      if (!data.session) { persist(); setTimeout(() => location.reload(), 1500); return; }
      setSaveError('');
      flush();
    }
    // a section changed here, or being sent right now, is left alone: its save merges what changed elsewhere
    const busy = (k: string) => dirty.current.has(k) || sendingNow.current.has(k);
    try {
      const { data, error } = await supabase.from('user_data').select('key, updated_at').eq('user_id', account.id);
      if (!account.current()) return;
      if (error || !data) return;
      const changed = data.filter((r) => bases.current.get(r.key)?.at !== r.updated_at && !busy(r.key)).map((r) => r.key);
      // A complete listing has fewer rows than Supabase's default 1,000-row cap.
      if (data.length < 1000) {
        const present = new Set(data.map((r) => r.key));
        for (const k of bases.current.keys()) if (!present.has(k) && !busy(k)) {
          bases.current.delete(k);
          const next = { ...latest.current }; delete next[k]; latest.current = next; setS(next); persist();
        }
      }
      if (!changed.length) { refreshSyncedAt(); return; }
      // each section on its own, small ones first: a large one (e.g. 60,000 words) never holds up a small one (e.g. the timer)
      const size = (k: string) => (Array.isArray(latest.current?.[k]) ? latest.current[k].length : 0);
      await Promise.all(changed.sort((a, b) => size(a) - size(b)).map(async (k) => {
        const was = bases.current.get(k)?.at;
        try {
          const { data: r, error: e } = await supabase.from('user_data').select('key, value, updated_at').eq('user_id', account.id).eq('key', k).maybeSingle();
          if (!account.current() || e || !r || busy(k)) return;
          const value = vaultKey ? await openRows(vaultKey, k, r.value) : r.value;
          // changed here while reading (or saved meanwhile, which is newer): the save merges them
          if (!account.current() || busy(k) || bases.current.get(k)?.at !== was) return;
          bases.current.set(k, { value, at: r.updated_at });
          showSection(k, value);
        } catch { /* this one next time */ }
      }));
    } catch { /* offline: next time */ }
  }, [showSection]);

  /** 📴 Opens the copy kept on this device, when Supabase can't be reached. False when there isn't one. */
  const openOffline = useCallback(async (id: string) => {
    const snap = await readSnapshot(id);
    if (!snap?.S || userRef.current !== id) return false;
    latest.current = snap.S;
    bases.current = new Map(snap.bases);
    snap.dirty.forEach((k) => dirty.current.add(k));
    setS(snap.S);
    setAuthenticated(true);
    setSaveError(offlineMsg());
    return true;
  }, []);

  const load = useCallback(async (id: string) => {
    const account = captureAccount();
    if (account.id !== id || userRef.current !== id) return;
    try {
      setLoadError('');
      setS(null);
      // ⛔ if Supabase is paused/down, open this device's copy instead of waiting forever
      if (await checkRestricted(sbUrl, sbKey)) {
        if (await openOffline(id)) return;
        setLoadError(PAUSED_MSG);
        setAuthReady(true);
        return;
      }
      // 📦 sections unchanged since this device last had them come from its own copy; only the rest are downloaded
      // (the words list alone is 8 MB). Not with the 🔒 vault on: its copy here may be in another form.
      const pre = await readSnapshot(id).catch(() => null);
      if (!account.current()) return;
      const mine = pre && !pre.S?.vault && Array.isArray(pre.bases) ? new Map<string, { value: any; at: string | null }>(pre.bases) : null;
      if (mine && pre) {
        // Show the saved copy at once: a big words list can take seconds to check and download, and the page is
        // usable meanwhile. Supabase's answer below replaces it section by section when it arrives.
        latest.current = pre.S;
        bases.current = new Map(pre.bases);
        dirty.current = new Set(pre.dirty || []);
        setS(pre.S);
        setAuthenticated(true);
        setAuthReady(true);
      }
      let data: { key: string; value: any; updated_at: string }[] | null = null, error: any = null;
      if (mine?.size) {
        const heads = await supabase.from('user_data').select('key, updated_at').eq('user_id', id);
        if (!account.current()) return;
        error = heads.error;
        if (!error && heads.data) {
          const stale = heads.data.filter((h: any) => { const b = mine.get(h.key); return !b || b.at !== h.updated_at || b.value === undefined; }).map((h: any) => h.key);
          const got = stale.length ? await supabase.from('user_data').select('key, value, updated_at').eq('user_id', id).in('key', stale) : { data: [], error: null };
          error = got.error;
          if (!error) data = heads.data.map((h: any) => (got.data || []).find((g: any) => g.key === h.key) || { key: h.key, value: mine.get(h.key)!.value, updated_at: h.updated_at });
        }
      } else {
        const all = await supabase.from('user_data').select('key, value, updated_at').eq('user_id', id);
        data = all.data; error = all.error;
      }
      if (!account.current()) return;
      if (error || !data) {
        if (isOffline(error) && (await openOffline(id))) return;
        console.error('Could not load from Supabase.', error); setLoadError('Could not load your data. Check your internet connection.'); return;
      }
      if (!account.current() || userRef.current !== id) return; // signed out (or in as someone else) meanwhile
      let raw: any = Object.fromEntries(data.map((r) => [r.key, r.value]));
      const saved = Object.fromEntries(data.map((r) => [r.key, JSON.stringify(r.value)]));
      bases.current = new Map(data.map((r) => [r.key, { value: r.value, at: r.updated_at }]));
      const moving = !data.length && (await localData());
      if (!account.current()) return;
      if (moving) {
        try { await moveLocalFiles(); } catch (err) { console.error('Could not copy photos to Supabase.', err); setLoadError('Could not copy this browser’s photos to your account. Try again.'); return; }
        if (!account.current()) return;
        raw = moving;
      }
      const s = upgrade(raw);
      if (loginPhone && (s.me?.phone !== loginPhone || s.me?.cc !== '+91')) s.me = { ...(s.me || {}), phone: loginPhone, cc: '+91' };
      // sections the upgrade changed (or that are new, like the starter categories) are saved back
      Object.keys(s).forEach((k) => { if (JSON.stringify(s[k]) !== saved[k]) dirty.current.add(k); });
      // 📴 changes made offline and not saved before the app was closed: saved now, merged with what's on the server
      const snap = moving ? null : await readSnapshot(id);
      if (!account.current() || userRef.current !== id) return;
      if (snap?.dirty?.length) {
        const was = new Map(snap.bases);
        snap.dirty.forEach((k) => {
          if (snap.S[k] === undefined) delete s[k]; else s[k] = snap.S[k];
          const b = was.get(k);
          if (b) bases.current.set(k, b); else bases.current.delete(k);
          dirty.current.add(k);
        });
      }
      latest.current = s;
      if (moving) {
        if (!(await flush())) { setLoadError('Could not copy this browser’s data to your account. Try again.'); return; }
        try { localStorage.setItem(MOVED_KEY, id); } catch {}
      } else timer.current = setTimeout(flush, SAVE_DELAY);
      setS(s);
      setAuthenticated(true);
      persist();
      sendPendingFiles();
    } catch (err) {
      if (!account.current()) return;
      if (isOffline(err) && (await openOffline(id))) return;
      console.error('Could not load from Supabase.', err);
      setLoadError('Could not load your data. Check your internet connection.');
    }
  }, [flush, openOffline, persist]);

  useEffect(() => {
    if (!supabaseConfigured) {
      setLoadError('Supabase is not set up: add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local.');
      setAuthReady(true);
      return;
    }
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      // 🔑 opened from a password-reset email: ask for the new password before anything else
      if (_event === 'PASSWORD_RECOVERY') setRecovering(true);
      let id = session?.user.id || null;
      // 📴 offline, Supabase can't refresh an expired login and reports nobody; the session it keeps here still says who it is
      if (!id && _event === 'INITIAL_SESSION' && typeof navigator !== 'undefined' && navigator.onLine === false) id = storedUserId((supabase.auth as any).storageKey) || lastUser() || null;
      // ⛔ nobody, at start-up, with someone signed in here before: is Supabase paused (it then refuses to renew the login)?
      // If so, open their copy on this device instead of the sign-in page
      if (!id && _event === 'INITIAL_SESSION' && (lastUser() || storedUserId((supabase.auth as any).storageKey))) {
        const was = lastUser() || storedUserId((supabase.auth as any).storageKey);
        setTimeout(async () => {
          if (userRef.current !== undefined && userRef.current !== null) return;
          if (await checkRestricted(sbUrl, sbKey)) {
            userRef.current = was; uid = was; setAccountOwner(was);
            dirty.current.clear(); bases.current = new Map(); vaultKey = null;
            if (!(await openOffline(was))) { setAuthenticated(false); setS(blank()); setLoadError(PAUSED_MSG); }
            setAuthReady(true);
          } else { userRef.current = null; uid = ''; setAccountOwner(''); setAuthenticated(false); setS(blank()); setAuthReady(true); }
        }, 0);
        return;
      }
      if (id) rememberUser(id);
      if (id === userRef.current) { setAuthReady(true); return; } // token refreshes etc.
      const previousId = uid, previous = latest.current, oldBases = [...bases.current];
      const unsaved = [...new Set([...dirty.current, ...sendingNow.current])];
      if (previousId && previous && unsaved.length) {
        const safeState = sealForStorage(previous);
        const safeBases = sealForStorage({ ...Object.fromEntries(oldBases.map(([k, b]) => [k, b.value])), vault: previous.vault });
        Promise.all([safeState, safeBases]).then(([S, values]) => writeSnapshot(previousId, { S, bases: oldBases.map(([k, b]) => [k, { value: values[k], at: b.at }]), dirty: unsaved, at: new Date().toISOString() })).catch(() => {});
      }
      userRef.current = id;
      uid = id || '';
      setAccountOwner(uid);
      clearTimeout(timer.current); clearTimeout(persistT.current);
      latest.current = null;
      dirty.current = new Set();
      flushing.current = null; sendingNow.current = new Set();
      setSaving(false); setAuthenticated(false);
      setSyncedAt('');
      loginPhone = emailPhone(session?.user.email);
      dirty.current.clear();
      bases.current = new Map();
      vaultKey = null;
      setVaultOpen(false);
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
    return () => { sub.subscription.unsubscribe(); clearTimeout(timer.current); clearTimeout(persistT.current); };
  }, [load]);

  // save straight away when the tab is hidden or closed
  useEffect(() => {
    const now = () => { if (document.visibilityState === 'hidden') flush(); else pull(); };
    const save = () => { flush(); };
    document.addEventListener('visibilitychange', now);
    window.addEventListener('focus', pull);
    window.addEventListener('pagehide', save);
    // and pick up changes from elsewhere while it's open
    const i = setInterval(() => { if (document.visibilityState === 'visible') pull(); }, PULL_EVERY);
    // straight away when another device saves; the check above is there if this connection drops
    let soon: any;
    // 📴 back online: what was kept on this device goes up, and what changed elsewhere comes down
    const online = () => { sendPendingFiles(); flush().then((ok) => { if (ok && !dirty.current.size) setSaveError(''); pull(); }); };
    const offline = () => setSaveError(offlineMsg());
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    const tabs = tabsChannel();
    const fromTab = () => { clearTimeout(soon); soon = setTimeout(pull, 150); };
    tabs?.addEventListener('message', fromTab);
    return () => { document.removeEventListener('visibilitychange', now); window.removeEventListener('focus', pull); window.removeEventListener('pagehide', save); clearInterval(i); clearTimeout(soon); tabs?.removeEventListener('message', fromTab); window.removeEventListener('online', online); window.removeEventListener('offline', offline); };
  }, [flush, pull]);

  // 📡 once signed in: your own channel, where your other devices say "saved" (see liveCh)
  useEffect(() => {
    if (!authenticated || !uid) return;
    let soon: any;
    const live = supabase.channel(`lm-saved-${uid}`, { config: { broadcast: { self: false } } })
      .on('broadcast', { event: 'saved' }, () => { clearTimeout(soon); soon = setTimeout(pull, 300); })
      .subscribe();
    liveCh = live;
    return () => { clearTimeout(soon); if (liveCh === live) liveCh = null; supabase.removeChannel(live); };
  }, [authenticated, pull]);

  // 📱 a phone number logs in as its made-up address (as always); ✉️ an email as itself
  // ✉️ an email that isn't an account's login, but is on the Profile of one made with a phone number: that account
  // (profile_email_login gives its login address only with that account's password)
  const login = useCallback(async (id: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email: loginEmail(id), password });
    if (!error) return '';
    if (id.includes('@') && /invalid login credentials/i.test(error.message)) {
      const { data, error: e2 } = await supabase.rpc('profile_email_login', { mail: id.trim(), pass: password });
      if (e2) return authMessage(e2.message, true);
      if (typeof data === 'string' && data) {
        const again = await supabase.auth.signInWithPassword({ email: data, password });
        return again.error ? authMessage(again.error.message, true) : '';
      }
    }
    return authMessage(error.message, id.includes('@'));
  }, []);
  const signup = useCallback(async (id: string, password: string) => {
    if (id.includes('@') && !isRealEmail(id)) return 'Enter a valid email address.';
    if (password.length < MIN_PASSWORD) return `Use a password of at least ${MIN_PASSWORD} characters.`;
    const { data, error } = await supabase.auth.signUp({ email: loginEmail(id), password });
    if (error) return authMessage(error.message, id.includes('@'));
    if (!data.session) return 'Account created, but Supabase is waiting for an email confirmation. Turn off “Confirm email” in Supabase › Authentication › Sign In / Providers › Email, then log in.';
    return '';
  }, []);
  const resetPassword = useCallback(async (email: string) => {
    if (!isRealEmail(email)) return 'Enter the email address your account uses.';
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: `${window.location.origin}/` });
    return error ? authMessage(error.message, true) : '';
  }, []);
  const [recovering, setRecovering] = useState(false);
  const setNewPassword = useCallback(async (password: string) => {
    if (password.length < MIN_PASSWORD) return `Use a password of at least ${MIN_PASSWORD} characters.`;
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return authMessage(error.message, true);
    setRecovering(false);
    return '';
  }, []);
  const logout = useCallback(async () => {
    // the copy on this device goes too, unless changes in it couldn't be saved (they'd be lost)
    if ((await flush()) && uid && !dirty.current.size) await dropSnapshot(uid);
    const result = await supabase.auth.signOut();
    if (!result?.error) rememberUser('');
  }, [flush]);

  // ↶ Undo: the lists as they were before each change you made (a click or key press just before it), newest last.
  // Changes moments apart (one save and what it sets off) are one step. Changes the app makes by itself aren't kept.
  const undos = useRef<{ at: number; label: string; prev: Record<string, any> }[]>([]);
  const [undoLabel, setUndoLabel] = useState('');
  useEffect(() => {
    const mark = () => { lastInput = Date.now(); };
    window.addEventListener('pointerdown', mark, true); window.addEventListener('keydown', mark, true);
    return () => { window.removeEventListener('pointerdown', mark, true); window.removeEventListener('keydown', mark, true); };
  }, []);
  // 🧾 a transaction: several changes saved (and undone) as one
  const transactionFns = useRef<((s: any) => any)[] | null>(null);
  const commit = useCallback((fn: (s: any) => any, label?: string, source: 'edit' | 'backupStatus' = 'edit') => {
    if (source === 'edit' && isEditLocked()) return;
    if (transactionFns.current) { transactionFns.current.push(fn); return; }
    if (!uid) return;
    setS((prev: any) => {
      const next = withSubjects(prev, withDebtBalances(prev, fn(prev)));
      if (label && Date.now() - lastInput < 2000) {
        const last = undos.current[undos.current.length - 1], now = Date.now();
        const step = last && now - last.at < 1500 ? last : { at: now, label, prev: {} as Record<string, any> };
        if (step !== last) { undos.current.push(step); if (undos.current.length > 30) undos.current.shift(); }
        step.at = now;
        Object.keys(next).forEach((k) => { if (prev[k] !== next[k] && !(k in step.prev)) step.prev[k] = prev[k]; });
        setTimeout(() => setUndoLabel(undos.current[undos.current.length - 1]?.label || ''), 0);
      }
      new Set([...Object.keys(prev), ...Object.keys(next)]).forEach((k) => { if (prev[k] !== next[k]) dirty.current.add(k); });
      latest.current = next;
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, SAVE_DELAY);
      setSaving(true);
      persist();
      return next;
    });
  }, [flush, persist]);

  const transaction = useCallback((action: () => void) => {
    if (isEditLocked()) return;
    if (transactionFns.current) { action(); return; }
    transactionFns.current = [];
    let operations: ((s: any) => any)[];
    try { action(); operations = transactionFns.current; } finally { transactionFns.current = null; }
    commit((before) => {
      let next = operations.reduce((s, fn) => fn(s), before);
      const priorIds = new Set((before._trash || []).map((x: any) => x.id));
      next = { ...next, _trash: (next._trash || []).map((entry: any) => priorIds.has(entry.id) ? entry : { ...entry, changes: relatedChanges(before, next, entry.section, entry.row.id) }) };
      return next;
    }, 'changing');
  }, [commit]);
  const add = useCallback((k: string, row: any) => commit((s) => {
    const rows = s[k] || [];
    if (k === 'jr' && rows.some((r: any) => r.id === row.id || r.date === row.date)) return s;
    const added = k === 'bud' ? withInitialBudgetPriceHistory(row, new Date().toISOString()) : row;
    const next = { ...s, [k]: [...rows, withFinishDate(k, undefined, added, today())] };
    if (k === 'word' && row.inBudget) return syncWordBudget(next, row);
    if (row.inWords && isWordDocument(k)) return syncDocWord(next, k, row);
    return next;
  }, 'adding'), [commit]);
  // 🗑️ deleted rows go to Deleted items (restore or remove for good from there)
  const del = useCallback((k: string, id: number) => commit((s) => {
    const row = (s[k] || []).find((r: any) => r.id === id);
    if (!row) return s;
    const next = { ...s, [k]: s[k].filter((r: any) => r.id !== id) };
    if (k === 'cdoc' && s.exp?.some((expense: any) => String(expense.doc) === String(id))) {
      next.exp = s.exp.map((expense: any) => String(expense.doc) === String(id) ? { ...expense, doc: null } : expense);
    }
    const entry = { id: crypto.randomUUID(), section: k, row, index: s[k].indexOf(row), deletedAt: new Date().toISOString(),
      ...(next.exp !== s.exp ? { changes: relatedChanges(s, next, k, id) } : {}) };
    return { ...next, _trash: [...(s._trash || []), entry] };
  }, 'deleting'), [commit]);
  const restoreDeleted = useCallback((id: string) => commit((s) => {
    const entry = (s._trash || []).find((x: any) => x.id === id);
    if (!entry) return s;
    const restored = restoreRelated(s, entry.changes || []);
    const rows = [...(restored[entry.section] || [])];
    if (rows.some((r: any) => String(r.id) === String(entry.row.id)
      || (entry.section === 'jr' && r.date === entry.row.date))) return s;
    rows.splice(Math.min(entry.index, rows.length), 0, entry.row);
    return { ...restored, [entry.section]: rows, _trash: s._trash.filter((x: any) => x.id !== id) };
  }, 'restoring'), [commit]);
  const purgeDeleted = useCallback((id: string) => commit((s) => ({ ...s, _trash: (s._trash || []).filter((x: any) => x.id !== id) })), [commit]);
  const patch = useCallback(
    (k: string, id: number, changes: any) =>
      commit((s) => {
        const rows = s[k] || [];
        if (k === 'jr' && changes.date !== undefined) {
          const previous = rows.find((r: any) => r.id === id);
          if (previous?.date !== changes.date && rows.some((r: any) => r.date === changes.date)) return s;
        }
        const previous = k === 'bud' ? rows.find((r: any) => r.id === id) : undefined;
        const date = typeof changes.edited === 'string' ? changes.edited : new Date().toISOString();
        const next = { ...s, [k]: rows.map((r: any) => {
          if (r.id !== id) return r;
          const next = { ...r, ...changes };
          const tracked = previous && k === 'bud' ? withBudgetPriceHistory(previous, next, date) : next;
          return withFinishDate(k, r, tracked, today());
        }) };
        if (isWordDocument(k)) {
          const doc = next[k].find((row: any) => row.id === id);
          return doc?.inWords ? syncDocWord(next, k, doc, rows.find((row: any) => row.id === id)) : next;
        }
        if (k !== 'word') return next;
        const word = next.word.find((row: any) => row.id === id);
        if (!word?.inBudget) return next;
        return syncWordBudget(next, word, rows.find((row: any) => row.id === id));
      }, 'the change'),
    [commit]
  );
  const undo = useCallback(() => {
    if (isEditLocked()) return;
    const step = undos.current.pop();
    setUndoLabel(undos.current[undos.current.length - 1]?.label || '');
    if (step) commit((s) => ({ ...s, ...step.prev }));
  }, [commit]);
  const setKey = useCallback((k: string, v: any) => commit((s) => {
    const value = typeof v === 'function' ? v(s[k]) : v;
    return value === s[k] ? s : { ...s, [k]: value };
  }), [commit]);
  // Scheduled backups still run during an edit lock. Only their result may change.
  const recordBackupStatus = useCallback(({ last, err }: { last?: string; err: string }) => commit((s) => ({
    ...s, bak: { ...s.bak, ...(last == null ? {} : { last }), err },
  }), undefined, 'backupStatus'), [commit]);
  const patchProfile = useCallback((changes: Record<string, unknown>) => commit((s) => ({ ...s, prof: { ...s.prof, ...changes } })), [commit]);
  // decrypted values shown in the app aren't a change: they don't count as edits to save
  const showOpened = useCallback(async () => {
    const key = vaultKey;
    if (!key) return;
    const account = captureAccount();
    const before = latest.current;
    const opened = await mapSections(before, (k, rows) => openRows(key, k, rows));
    account.assert();
    setS((prev: any) => {
      const next = { ...prev };
      [...Object.keys(SEALED), '_trash'].forEach((k) => { if (prev[k] === before[k]) next[k] = opened[k]; });
      [...Object.keys(SEALED), '_trash'].forEach((k) => { const b = bases.current.get(k); if (b && prev[k] === before[k]) bases.current.set(k, { ...b, value: opened[k] }); });
      latest.current = next;
      return next;
    });
  }, []);
  const vaultSetup = useCallback(async (passphrase: string) => {
    if (latest.current?.vault) throw new Error('Encryption is already on.');
    requireEditing();
    const account = captureAccount();
    const { meta, key, recovery } = await createVault(passphrase);
    account.assert();
    vaultKey = key;
    [...Object.keys(SEALED), '_trash'].forEach((k) => { if (latest.current?.[k] !== undefined) dirty.current.add(k); });
    commit((s) => ({ ...s, vault: meta }));
    setVaultOpen(true);
    return recovery;
  }, [commit]);
  const vaultUnlock = useCallback(async (secret: string) => {
    const account = captureAccount();
    const key = await unlockVault(latest.current?.vault as VaultMeta, secret);
    account.assert();
    if (!key) return false;
    vaultKey = key;
    await showOpened();
    setVaultOpen(true);
    // anything saved unencrypted meanwhile (an old tab, a restored backup) gets sealed now
    [...Object.keys(SEALED), '_trash'].forEach((k) => dirty.current.add(k));
    flush();
    return true;
  }, [flush, showOpened]);
  const vaultLock = useCallback(async () => {
    const key = vaultKey;
    if (!key) return;
    if (!(await flush())) return;
    const account = captureAccount();
    const sealed = await mapSections(latest.current, (k, rows) => sealRows(key, k, rows));
    account.assert();
    vaultKey = null;
    latest.current = sealed;
    setS(sealed);
    setVaultOpen(false);
  }, [flush]);
  const vaultChange = useCallback(async (passphrase: string) => {
    if (!vaultKey) throw new Error('Unlock first.');
    requireEditing();
    const account = captureAccount();
    const meta = await rewrapVault(latest.current.vault, vaultKey, passphrase);
    account.assert();
    commit((s) => ({ ...s, vault: meta }));
    await flush();
  }, [commit, flush]);
  const replaceAll = useCallback((data: any) => { commit((prev) => ({
        ...data,
        // restoring never removes encryption: older plain values are sealed on saving
        ...(prev.vault || data.vault ? { vault: prev.vault || data.vault } : {}),
        ...(Array.isArray(data.todo) ? { todo: withTodoStatus(data.todo) } : {}),
        ...Object.fromEntries(REPEAT_KEYS.filter((k) => Array.isArray(data[k])).map((k) => [k, withRepeat(data[k])])),
        [FIN_CATS_KEY]: Array.isArray(data[FIN_CATS_KEY]) ? withCatIcons(data[FIN_CATS_KEY]) : seedFinCats(),
        [PROD_CATS_KEY]: Array.isArray(data[PROD_CATS_KEY]) ? withProdIcons(data[PROD_CATS_KEY]) : seedProdCats(),
      })); setTimeout(showOpened, 0); }, [commit, showOpened]);

  // a stable reader keeps lists (especially the 60k-word one) from being copied and sorted again on every re-render
  const list = useCallback((k: string) => (S?.[k] || []), [S]);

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
  return (
    <StoreCtx.Provider value={{ S, authReady, authenticated, login, signup, resetPassword, recovering, setNewPassword, logout, syncedAt, saveError, saveStatus: saveError ? (isOffline() ? 'offline' : 'error') : saving ? 'saving' : 'saved', retrySync: async () => { await sendPendingFiles(); return flush(); }, restoreDeleted, purgeDeleted, transaction, loginPhone, add, del, patch, setKey, recordBackupStatus, patchProfile, replaceAll, undo, undoLabel, list, vault: !S.vault ? 'off' : vaultOpen ? 'open' : 'locked', vaultSetup, vaultUnlock, vaultLock, vaultChange }}>
      {children}
    </StoreCtx.Provider>
  );
}

/* ---------- Photos and attachments (data URLs) live in the user_files table ---------- */

const PAGE = 500;

function files(store: 'p' | 'att' | 'bak') {
  const owned = () => captureAccount();
  async function upload(x: any, account = owned()) {
    account.assert();
    if (x._lite) {
      const { _lite, ...rest } = x;
      if (rest.data) x = rest;
      else {
        const { data: had, error } = await supabase.from('user_files').select('value').eq('user_id', account.id).eq('store', store).eq('id', String(x.id)).maybeSingle();
        account.assert();
        if (error) throw error;
        if (!had?.value?.data) throw new Error('Could not find the full photo to save.');
        x = { ...had.value, ...rest };
      }
    }
    account.assert();
    const { error } = await supabase.from('user_files').upsert({ user_id: account.id, store, id: String(x.id), value: x, updated_at: new Date().toISOString() });
    account.assert();
    if (error) throw error;
  }
  async function removeNow(id: string | number, account = owned()) {
    account.assert();
    const { error } = await supabase.from('user_files').delete().eq('user_id', account.id).eq('store', store).eq('id', String(id));
    account.assert();
    if (error) throw error;
  }
  return {
    all: async () => {
      const account = owned(), out: any[] = [];
      for (let from = 0; ; from += PAGE) {
        account.assert();
        const { data, error } = await supabase.from('user_files').select('value').eq('user_id', account.id).eq('store', store).order('id').range(from, from + PAGE - 1);
        account.assert();
        if (error) throw error;
        out.push(...data.map((r) => r.value));
        if (data.length < PAGE) return out;
      }
    },
    where: async (field: string, value: string) => {
      const account = owned();
      const { data, error } = await supabase.from('user_files').select('value').eq('user_id', account.id).eq('store', store).eq(`value->>${field}`, value);
      account.assert();
      if (error) throw error;
      return data.map((r) => r.value);
    },
    get: async (id: string | number) => {
      const account = owned();
      const waiting = await pendingFile(store, id, account.id);
      account.assert();
      if (waiting) return waiting.op === 'put' ? waiting.x : undefined;
      const { data, error } = await supabase.from('user_files').select('value').eq('user_id', account.id).eq('store', store).eq('id', String(id)).maybeSingle();
      account.assert();
      if (error) throw error;
      return data ? data.value : undefined;
    },
    put: async (x: any) => {
      if (store !== 'bak') requireEditing();
      const account = owned();
      if (isOffline()) { await queueFile({ uid: account.id, store, id: String(x.id), op: 'put', x }); return; }
      try { await upload(x, account); } catch (err) {
        account.assert();
        if (!isOffline(err)) throw err;
        await queueFile({ uid: account.id, store, id: String(x.id), op: 'put', x });
      }
    },
    remove: async (id: string | number) => {
      if (store !== 'bak') requireEditing();
      const account = owned();
      if (isOffline()) { await queueFile({ uid: account.id, store, id: String(id), op: 'remove' }); return; }
      try { await removeNow(id, account); } catch (err) {
        account.assert();
        if (!isOffline(err)) throw err;
        await queueFile({ uid: account.id, store, id: String(id), op: 'remove' });
      }
    },
    clear: async () => {
      if (store !== 'bak') requireEditing();
      const account = owned();
      const { error } = await supabase.from('user_files').delete().eq('user_id', account.id).eq('store', store);
      account.assert();
      if (error) throw error;
    },
    upload, removeNow,
  };
}

/** 📴 Uploads (and removes) the photos and attachments changed while offline; any that still can't go wait for next time. */
let sending = false;
export async function sendPendingFiles() {
  if (sending || !uid || isOffline()) return;
  sending = true;
  const account = captureAccount();
  try {
    for (const p of (await pendingFiles()).filter((x) => x.uid === account.id)) {
      try {
        account.assert();
        const f = files(p.store as 'p' | 'att' | 'bak');
        if (p.op === 'put') await f.upload(p.x, account); else await f.removeNow(p.id, account);
        account.assert();
        await doneFile(p);
      } catch (err) { if (!account.current() || isOffline(err)) break; console.error('Could not upload a file saved offline.', err); }
    }
  } finally { sending = false; }
}

export const photoDB = {
  ...files('p'),
  /** Last update times for the photo sort without downloading any images. */
  updatedAt: async (): Promise<Record<string, string>> => {
    const account = captureAccount();
    const dates: Record<string, string> = {};
    for (let from = 0; ; from += PAGE) {
      account.assert();
      const { data, error } = await supabase.from('user_files').select('id,updated_at')
        .eq('user_id', account.id).eq('store', 'p').order('id').range(from, from + PAGE - 1);
      account.assert();
      if (error) throw error;
      for (const row of data) dates[String(row.id)] = row.updated_at;
      if (data.length < PAGE) return dates;
    }
  },
  /** Every photo without its full image (`_lite`, with its thumbnail): what lists need, a fraction of the download. */
  // `onPage`: what has arrived so far, after each page (so the first photos show before the rest have come)
  thumbs: async (onPage?: (sofar: any[]) => void): Promise<any[]> => {
    const account = captureAccount(), out: any[] = [];

    for (let from = 0; ; from += PAGE) {
      account.assert();
      const { data, error } = await supabase.rpc('photo_thumbs', { from_row: from, page_size: PAGE });
      account.assert();
      if (error) return photoDB.all();
      out.push(...(data as any[]));
      if ((data as any[]).length < PAGE) return out;
      onPage?.(out.slice());
    }
  },
};

/** A photo's full image: what it has, or (a thumbnail-only copy) fetched from the account. */
export const fullPhoto = async (p: any) => (p?._lite && !p.data ? { ...p, ...(await photoDB.get(p.id)) } : p);
/** The picture to show when a photo is opened: its thumbnail straight away, then the full image. */
export function useFullSrc(p: any) {
  const [full, setFull] = useState<{ photo: any; src: string } | null>(null);
  useEffect(() => {
    if (!p?._lite || p.data) return;
    let on = true;
    photoDB.get(p.id).then((x) => { if (on && x?.data) setFull({ photo: p, src: x.data }); }).catch(() => {});
    return () => { on = false; };
  }, [p]);
  return p ? p.data || p.url || (full?.photo === p ? full.src : p.th) || '' : '';
}

/** Attachments: { id, name, type, data (data URL) }. Rows keep only { id, name, type }. */
export const attDB = files('att');

/** A backup's id: "bak-<time>-<size>-<p if with photos><a if automatic>"; older ones are just "bak-<time>". */
export const backupId = (ms: number, size: number, photos: boolean, auto: boolean) => `bak-${ms}-${size}-${photos ? 'p' : ''}${auto ? 'a' : ''}`;
export const backupInfo = (id: string) => {
  const [, ms, size, kind = ''] = id.split('-');
  return { id, at: new Date(+ms || 0).toISOString(), size: +size || 0, photos: kind.includes('p'), auto: kind.includes('a') };
};

/** Backups (Settings › Backups): { id, at, size, photos, data } where data is an export file's contents. */
export const backupDB = {
  ...files('bak'),
  /** newest first. Only the ids are read (they say when, how big and what kind): reading inside a large backup can time out.
   * 10-minute restore points (`snap-` ids) live in the same store but are listed separately, so they don't crowd this list. */
  list: async (): Promise<{ id: string; at: string; size: number; photos: boolean; auto: boolean }[]> => {
    const { data, error } = await supabase.from('user_files').select('id').eq('store', 'bak');
    if (error) throw error;
    return (data as any[]).map((r) => String(r.id)).filter((id) => !id.startsWith('snap-')).map(backupInfo).sort((a, b) => b.at.localeCompare(a.at));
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
  const account = captureAccount(), d = await openLocal();
  if (!d) return;
  try {
    account.assert();
    for (const [store, db] of [['p', photoDB], ['att', attDB]] as const) {
      const rows = await readLocal(d, store);
      for (const x of rows) { account.assert(); await db.put(x); }
    }
  } finally { d.close(); }
}

export function usePhotos() {
  const [photos, setPhotos] = useState<any[] | null>(null);
  const here = useRef(true);
  const load = useCallback(async () => {
    // ⚡ last visit's list first (this device), then the fresh one; with nothing saved, each page shows as it comes
    const me = uid, saved = await savedPhotoList(me);
    if (saved && here.current) setPhotos((now) => now || saved);
    const got = await photoDB.thumbs((sofar) => { if (!saved && here.current) setPhotos(sofar); }).catch(() => null);
    if (!got) { if (here.current) setPhotos((now) => now || []); return; }
    if (here.current) setPhotos(got);
    savePhotoList(me, got);
  }, []);
  useEffect(() => {
    here.current = true;
    load();
    window.addEventListener('lm-shared-photos-added', load);
    return () => {
      here.current = false;
      window.removeEventListener('lm-shared-photos-added', load);
    };
  }, [load]);
  const updatePhoto = (photo: any) => setPhotos((rows) => rows?.map((row) => row.id === photo.id ? photo : row) ?? null);
  return { photos, reload: load, updatePhoto };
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

/**
 * Resize an image file into a full-size (1280px) and thumbnail (320px) data URL: JPEG, or for a PNG a WebP (see below).
 * Decoded with createImageBitmap first (it follows the photo's rotation and reads more formats), else as an <img>; a file
 * neither can read (e.g. a HEIC on a browser without HEIC support) is kept as it is when it's under 5 MB.
 */
const readAsUrl = (file: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onerror = () => rej(new Error('Couldn’t read the file.')); r.onload = () => res(r.result as string); r.readAsDataURL(file); });
const loadImg = (src: string) => new Promise<HTMLImageElement>((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('not an image this browser can open')); im.src = src; });
export const shrinkImage = async (file: File): Promise<{ data: string; th: string }> => {
  let pic: ImageBitmap | HTMLImageElement | null = null;
  try { if (typeof createImageBitmap === 'function') pic = await createImageBitmap(file, { imageOrientation: 'from-image' } as any); } catch { pic = null; }
  if (!pic) {
    const url = await readAsUrl(file);
    try { pic = await loadImg(url); } catch {
      // a format this browser can't draw (HEIC, some RAW): kept as it is when small enough
      if (file.size <= 5 * 1024 * 1024 && /^data:image\//.test(url)) return { data: url, th: url };
      throw new Error(`${file.name || 'This photo'} is in a format this browser can’t open${/heic|heif/i.test(file.type + file.name) ? ' (HEIC: share it as JPEG, or change the camera to “Most compatible”)' : ''}.`);
    }
  }
  const w = (pic as any).width, h = (pic as any).height;
  const make = (max: number) => {
    const k = Math.min(1, max / Math.max(w, h));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * k));
    c.height = Math.max(1, Math.round(h * k));
    c.getContext('2d')!.drawImage(pic as any, 0, 0, c.width, c.height);
    if (file.type !== 'image/png') return c.toDataURL('image/jpeg', 0.82);
    // a PNG (e.g. a cut-out with its background removed, a screenshot) keeps its transparency as a WebP, a fraction
    // of a PNG's size; where WebP can't be made (older Safari): a JPEG when it has no see-through parts, else a PNG
    const webp = c.toDataURL('image/webp', 0.85);
    if (webp.startsWith('data:image/webp')) return webp;
    const px = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    for (let i = 3; i < px.length; i += 4) if (px[i] < 255) return c.toDataURL('image/png');
    return c.toDataURL('image/jpeg', 0.82);
  };
  const out = { data: make(1280), th: make(320) };
  if ('close' in (pic as any)) (pic as any).close();
  return out;
};
