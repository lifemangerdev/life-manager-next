import { C } from './config';
import { SEALED } from './vault';

/** Which notes belong to a business/job notes tab. */
export function notesForTab(S: any, biz: string) {
  const notes = Array.isArray(S?.note) ? S.note : [];
  return notes.filter((n: any) => {
    const share = n?.share;
    if (share !== 'Work' && share !== 'Both') return false;
    const ids = ([] as any[]).concat(n?.biz ?? []).map(String).filter(Boolean);
    return ids.includes(String(biz));
  }).map((n: any) => {
    const out = { ...n };
    // attached files/voice blobs stay private to the owner's account
    delete out.pics;
    Object.keys(out).forEach((k) => { const v = out[k]; if (v && typeof v === 'object' && !Array.isArray(v) && 'id' in v && 'name' in v) out[k] = null; });
    (C.note?.f || []).forEach((f: any) => { if (f.t === 'file') out[f.n] = null; if (f.t === 'password' || f.mask) delete out[f.n]; });
    out.voice = [];
    return out;
  });
}

export type NoteShare = { id: string; code: string; role: 'viewer' | 'editor'; biz: string; name: string };

export function noteShareSnapshot(S: any, share: Pick<NoteShare, 'biz' | 'name' | 'role'>) {
  return {
    me: { name: 'Guest' },
    prof: { cur: 'INR', dfmt: S?.prof?.dfmt || 'dmy', tfmt: S?.prof?.tfmt || '12', wstart: S?.prof?.wstart ?? 1 },
    note: notesForTab(S, share.biz),
    noteShare: { biz: share.biz, name: share.name, role: share.role },
  };
}
