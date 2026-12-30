/*
 * The sidebar's search (Ctrl / ⌘ K) also finds your data: every typed word must appear somewhere in an item (its name
 * or any of its text, but never masked fields such as passwords and ID numbers). Each result opens the page it's on.
 */
import { C, NAV, inScope, Scope } from './config';

// where each kind of item lives: [collection, section, tab]
const SOURCES: [string, string, string][] = [
  ['goal', 'goals', 'x'], ['todo', 'todo', 'x'], ['hab', 'habits', 'x'], ['sch', 'sched', 'ideal'], ['schi', 'sched', 'ideal'], ['scht', 'sched', 'ideal'], ['ev', 'cal', 'x'], ['tt', 'timer', 'x'],
  ['jr', 'jr', 'x'], ['note', 'notes', 'x'],
  ['word', 'study', 'word'], ['wsub', 'study', 'subj'], ['edu', 'study', 'edu'], ['sk', 'study', 'sk'], ['plc', 'places', 'x'], ['sect', 'places', 'x'], ['bldg', 'places', 'x'], ['road', 'places', 'x'], ['soc', 'places', 'x'], ['hotel', 'places', 'x'], ['banq', 'places', 'x'], ['pg', 'places', 'x'], ['school', 'places', 'x'], ['mall', 'places', 'x'], ['metro', 'places', 'x'], ['chowk', 'places', 'x'], ['cowork', 'places', 'x'], ['comp', 'lists', 'comp'], ['feat', 'lists', 'feat'], ['val', 'lists', 'val'], ['role', 'lists', 'role'], ['mood', 'lists', 'mood'], ['camp', 'mkt', 'x'], ['mchan', 'mkt', 'x'], ['touch', 'mkt', 'x'], ['aud', 'mkt', 'x'], ['room', 'places', 'x'], ['ctag', 'lists', 'tags'], ['sw', 'lists', 'sw'], ['pw', 'lists', 'pw'], ['idea', 'lists', 'idea'], ['activityAchievementLog', 'lists', 'activityAchievementLog'], ['decision', 'lists', 'decision'], ['bag', 'lists', 'bag'], ['pcat', 'lists', 'area'], ['qt', 'study', 'qt'], ['ven', 'lists', 'ven'],
  ['bk', 'study', 'bk'], ['video', 'study', 'video'], ['crs', 'study', 'crs'], ['mus', 'study', 'mus'], ['sing', 'study', 'mus'], ['mv', 'study', 'mv'], ['dcm', 'study', 'dcm'], ['pod', 'study', 'pod'], ['blog', 'study', 'blog'],
  ['con', 'rel', 'contacts'], ['nm', 'rel', 'notmet'],
  ['exp', 'fin', 'exp'], ['inc', 'fin', 'inc'], ['rfd', 'fin', 'out'], ['bank', 'fin', 'banks'], ['bud', 'fin', 'budget'], ['sav', 'fin', 'sav'], ['debt', 'fin', 'debt'], ['inv', 'fin', 'invest'],
  ['wk', 'work', 'wk'], ['frl', 'work', 'frl'], ['biz', 'work', 'biz'],
  ['wp', 'health', 'x'], ['muscle', 'health', 'x'], ['exer', 'health', 'x'], ['yoga', 'health', 'x'], ['meal', 'diet', 'x'], ['water', 'diet', 'x'], ['dish', 'diet', 'x'], ['cdoc', 'docs', 'x'],
  ['adh', 'docs', 'x'], ['pan', 'docs', 'x'], ['vid', 'docs', 'x'], ['bcert', 'docs', 'x'], ['dlc', 'docs', 'x'], ['psp', 'docs', 'x'], ['msh', 'docs', 'x'],
  ['fb', 'feedback', 'fb'], ['bug', 'feedback', 'bug'],
];

export type DataHit = { k: string; id: any; tab: string; sub: string; icon: string; name: string; where: string; detail: string };

const DOC_NAMES: Record<string, string> = { adh: 'Aadhaar Card', pan: 'PAN Card', vid: 'Voter ID', bcert: 'Birth Certificate', dlc: 'Driving Licence', psp: 'Passport', msh: 'Marksheet' };
const plain = (html: string) => String(html || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
/** A row's name: the collection's naming field (Journal: its date, Notes: its title). */
export const nameOf = (k: string, r: any) => {
  if (k === 'jr') return `Journal · ${r.date || ''}`;
  // documents named by their type (their numbers stay out of search)
  if (DOC_NAMES[k]) return DOC_NAMES[k];
  if (k === 'note') return r.title || plain(r.html).slice(0, 60) || 'Untitled note';
  const c = C[k];
  const f = c && ((c.name && c.f.find((x) => x.n === c.name)) || c.f.find((x) => (!x.t || x.t === 'text' || x.t === 'combo') && !x.mask && x.n !== 'notes'));
  return String((f && r[f.n]) || r.title || r.name || '').trim() || '—';
};
/**
 * All of a row's searchable text: only the fields its list defines, never masked ones (passwords, ID numbers), files or
 * photos; journal entries and notes add their text (without its formatting).
 */
const textOf = (k: string, r: any) => {
  const out: string[] = [];
  const add = (v: any) => {
    if (typeof v === 'string') out.push(v);
    else if (typeof v === 'number') out.push(String(v));
    else if (Array.isArray(v)) v.forEach((x: any) => out.push(typeof x === 'string' ? x : x && typeof x.t === 'string' ? x.t : ''));
  };
  if (k === 'jr' || k === 'note') { out.push(plain(r.html), r.title || '', ...[].concat(r.tags || [])); return out.join(' '); }
  (C[k]?.f || []).forEach((f) => { if (!f.mask && f.t !== 'password' && f.t !== 'file' && f.t !== 'links' && !f.derive) add(r[f.n]); });
  return out.join(' ');
};

/** Items matching every word, best first (name matches before text matches), at most `max`. */
export function searchData(list: (k: string) => any[], words: string[], max = 8, options: { scope?: Scope; section?: string; readOnly?: boolean } = {}): DataHit[] {
  if (!words.length) return [];
  const hits: (DataHit & { score: number })[] = [];
  for (const [k, tab, sub] of SOURCES) {
    if (options.section && tab !== options.section) continue;
    if (options.readOnly && ['docs', 'profile', 'set', 'feedback', 'photos', 'health', 'diet', 'jr', 'study'].includes(tab)) continue;
    const n = NAV.find((x) => x.k === tab), s = n?.subs.find((x) => x.k === sub);
    if (options.scope && options.scope !== 'all' && n?.scope && n.scope !== options.scope) continue;
    const where = n ? (n.subs.length > 1 && s ? `${n.t} › ${s.t}` : n.t) : tab;
    for (const r of list(k)) {
      if (C[k] && !inScope(C[k], r, options.scope || 'all')) continue;
      if (k === 'word' && r.arch) continue; // an archived word is out of the way, in Words' Archived section
      const name = nameOf(k, r), text = textOf(k, r), hay = (name + ' ' + text).toLowerCase(), low = name.toLowerCase();
      if (!words.every((w) => hay.includes(w))) continue;
      const inName = words.every((w) => low.includes(w));
      // a short snippet around the first word when it's only in the text
      let detail = '';
      if (!inName) { const i = text.toLowerCase().indexOf(words[0]); detail = (i > 30 ? '…' : '') + text.slice(Math.max(0, i - 30), i + 50).trim() + '…'; }
      hits.push({ k, id: r.id, tab, sub, icon: n?.i || '•', name, where, detail, score: (inName ? 0 : 2) + (low.startsWith(words[0]) ? -1 : 0) });
    }
  }
  return hits.sort((a, b) => a.score - b.score || a.name.localeCompare(b.name)).slice(0, max);
}
