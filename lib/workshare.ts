import { BIZ_CATS_KEY, C, hasScope, rowScope, WORK_CATS_KEY } from './config';
import { FIN_CATS_KEY, PROD_CATS_KEY } from './categories';
import { SEALED } from './vault';

/*
 * 💼 Work access: someone with a link and a secret code sees your Work side, read-only. Only what's picked here is encrypted
 * and stored for them, so nothing personal ever reaches their browser, whatever the pages they open would try to show.
 */
export const MIN_WORK_CODE = 8;
export const cleanWorkCode = (s: string) => s.replace(/[\s-]/g, '');

// work by nature, or just names the work rows' labels need
const WHOLE = ['biz', 'wk', 'frl', WORK_CATS_KEY];
const NAMES = [PROD_CATS_KEY, FIN_CATS_KEY, BIZ_CATS_KEY];
const NEVER = ['pw', ...Object.keys(SEALED)];
const PROF_KEYS = ['cur', 'dfmt', 'tfmt', 'wstart', 'mode', 'accent', 'font', 'appLang'];

/** A row without what can't be opened or shouldn't go: photos and files (they stay private to your account) and any password field. */
function bare(k: string, r: any) {
  const out = { ...r };
  delete out.pics;
  // an attached file wherever it's kept: its name can say what it is
  Object.keys(out).forEach((n) => { const v = out[n]; if (v && typeof v === 'object' && !Array.isArray(v) && 'id' in v && 'name' in v) out[n] = null; });
  (C[k]?.f || []).forEach((f) => { if (f.t === 'file') out[f.n] = null; if (f.t === 'password' || f.mask) delete out[f.n]; });
  return out;
}

/** Which of your work to share: `only` the jobs, businesses and clients picked ("wk:1", "biz:2", "frl:3"), and `general`: work tied to none of them. Without `only`, all of it. */
export type WorkPick = { only?: string[]; general?: boolean };
/** The job, business or client a row is for, in that form (rows say so in `biz`: "<id>" or "wk:<id>", and in `work`: "<id>", "biz:<id>" or "frl:<id>"). */
export function workKeysOf(r: any): string[] {
  const biz = ([] as any[]).concat(r.biz ?? []).map(String).filter(Boolean).map((x) => (x.includes(':') ? x : `biz:${x}`));
  const work = r.work ? [String(r.work).includes(':') ? String(r.work) : `wk:${r.work}`] : [];
  return [...biz, ...work];
}
const OWN_KEY: Record<string, string> = { biz: 'biz', wk: 'wk', frl: 'frl' };

export function workSnapshot(S: any, pick: WorkPick = {}) {
  const only = pick.only ? new Set(pick.only) : null;
  const picked = (k: string, r: any) => {
    // you yourself (the 👤 Me contact) never go: your phone, email and birthday stay yours
    if (k === 'con' && r.self) return false;
    if (!only) return true;
    if (OWN_KEY[k]) return only.has(`${k}:${r.id}`);
    const keys = workKeysOf(r);
    return keys.length ? keys.some((x) => only.has(x)) : !!pick.general;
  };
  const out: any = { me: { name: 'Guest' }, prof: Object.fromEntries(PROF_KEYS.filter((k) => S.prof?.[k] !== undefined).map((k) => [k, S.prof[k]])) };
  for (const k of Object.keys(C)) {
    if (NEVER.includes(k) || !Array.isArray(S[k])) continue;
    if (WHOLE.includes(k)) out[k] = S[k].filter((r: any) => picked(k, r)).map((r: any) => bare(k, r));
    else if (hasScope(C[k])) out[k] = S[k].filter((r: any) => rowScope(C[k], r) !== 'life' && picked(k, r)).map((r: any) => bare(k, r));
  }
  NAMES.forEach((k) => { if (Array.isArray(S[k])) out[k] = S[k]; });
  return out;
}

/** Sections a viewer of the Work side has no use for: personal by nature, or holding nothing shared. */
export const WORK_HIDDEN_TABS = ['diet', 'health', 'study', 'jr', 'photos', 'docs', 'feedback', 'profile', 'set'];
