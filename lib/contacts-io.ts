/* ---------- Contacts import / export ----------
 * Reads Google Contacts exports (Google CSV, the older Outlook-style CSV, or vCard) into contact rows,
 * and writes contacts back out as Google CSV or vCard, both of which Google Contacts can import.
 */
import { C, COUNTRY_CODES } from './config';

const CODES = COUNTRY_CODES.map(([c]) => c).sort((a, b) => b.length - a.length);
const linkField = (n: string) => C.con.f.find((f) => f.n === n)!.link!;

/** Minimal RFC 4180 parser: quoted fields, doubled quotes, newlines inside quotes. */
export function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cur = '', q = false;
  const s = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) {
      if (ch === '"' && s[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && s[i + 1] === '\n') i++;
      row.push(cur); cur = '';
      if (row.some((x) => x.trim())) rows.push(row);
      row = [];
    } else cur += ch;
  }
  row.push(cur);
  if (row.some((x) => x.trim())) rows.push(row);
  return rows;
}

/** "+91 98765 43210" → { cc: '+91', phone: '98765 43210' }; numbers without a known code keep the default +91. */
function splitPhone(raw: string) {
  const p = raw.trim();
  if (!p.startsWith('+')) return { cc: '+91', phone: p };
  const digits = p.replace(/[^\d+]/g, '');
  const cc = CODES.find((c) => digits.startsWith(c));
  if (!cc) return { cc: '+91', phone: p };
  // drop the code (and the separator after it) from the number as typed
  let n = 0, i = 0;
  while (i < p.length && n < cc.length) { if (/[\d+]/.test(p[i])) n++; i++; }
  return { cc, phone: p.slice(i).replace(/^[\s-]+/, '') };
}

/** Full dates only ("1990-05-12", "19900512", "May 12, 1990"); a birthday without a year ("--05-12") can't be stored. */
function toDate(raw: string): string {
  const v = raw.trim();
  if (!v || v.startsWith('--')) return '';
  const m = v.match(/^(\d{4})-?(\d{2})-?(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  const d = new Date(v);
  if (isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const GENDERS: Record<string, string> = { male: 'Male', m: 'Male', female: 'Female', f: 'Female', 'non-binary': 'Non-binary', other: 'Other' };

type Draft = { name: string; nick?: string; phone?: string; email?: string; bday?: string; anniv?: string; gender?: string; title?: string; org?: string; urls?: string[]; notes?: string; partial?: string[] };

/** A parsed contact as a stored row. */
function toRow(d: Draft, id: number) {
  const row: any = { id, name: d.name.trim(), nick: d.nick || '', photo: null, gender: d.gender || '', rel: '', desig: d.title ? [d.title] : [], cc: '+91', phone: '', email: d.email || '', li: '', ig: '', x: '', bcountry: '', bstate: '', bcity: '', bday: d.bday || '', anniv: d.anniv || '', met: '', last: '', died: '', created: new Date().toISOString() };
  if (d.phone) Object.assign(row, splitPhone(d.phone));
  const notes = [d.notes || ''];
  if (d.org) notes.push(`Company: ${d.org}`);
  (d.partial || []).forEach((x) => notes.push(x));
  for (const u of d.urls || []) {
    let hit = false;
    for (const k of ['li', 'ig', 'x']) {
      const m = u.match(linkField(k).from);
      if (m && !row[k]) { row[k] = m[1]; hit = true; break; }
    }
    if (!hit && u.trim()) notes.push(`Website: ${u.trim()}`);
  }
  row.notes = notes.filter(Boolean).join('\n');
  return row;
}

// Google exports several values in one cell joined by " ::: "
const first = (v: string | undefined) => String(v || '').split(' ::: ')[0].trim();

function fromCSV(text: string): Draft[] {
  const [head, ...rows] = parseCSV(text);
  if (!head) return [];
  const idx = new Map(head.map((h, i) => [h.trim().toLowerCase(), i]));
  const get = (r: string[], ...names: string[]) => {
    for (const n of names) { const i = idx.get(n.toLowerCase()); if (i !== undefined && r[i]?.trim()) return r[i].trim(); }
    return '';
  };
  // numbered columns: "Phone 1 - Value", "Phone 2 - Value", …
  const numbered = (r: string[], kind: string, part = 'Value') =>
    head.map((h, i) => (new RegExp(`^${kind} \\d+ - ${part}$`, 'i').test(h.trim()) ? first(r[i]) : '')).filter(Boolean);
  return rows.map((r) => {
    const given = get(r, 'First Name', 'Given Name'), middle = get(r, 'Middle Name', 'Additional Name'), family = get(r, 'Last Name', 'Family Name');
    const name = get(r, 'Name') || [get(r, 'Name Prefix'), given, middle, family, get(r, 'Name Suffix')].filter(Boolean).join(' ') || get(r, 'Nickname') || first(numbered(r, 'E-mail')[0]) || get(r, 'Organization Name', 'Organization 1 - Name');
    const bdayRaw = get(r, 'Birthday');
    // events: "Anniversary" label → marriage anniversary
    let anniv = '';
    head.forEach((h, i) => {
      const m = h.trim().match(/^Event (\d+) - Label$/i);
      if (m && /anniversary/i.test(r[i] || '')) anniv = toDate(get(r, `Event ${m[1]} - Value`));
    });
    const partial = bdayRaw && !toDate(bdayRaw) ? [`Birthday: ${bdayRaw.replace(/^--/, '')}`] : [];
    return {
      name, nick: get(r, 'Nickname'), phone: numbered(r, 'Phone')[0], email: numbered(r, 'E-mail')[0],
      bday: toDate(bdayRaw), anniv, gender: GENDERS[get(r, 'Gender').toLowerCase()] || '',
      title: get(r, 'Organization Title', 'Organization 1 - Title'), org: get(r, 'Organization Name', 'Organization 1 - Name'),
      urls: numbered(r, 'Website'), notes: get(r, 'Notes'), partial,
    };
  });
}

const unescapeV = (v: string) => v.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');

function fromVCard(text: string): Draft[] {
  // unfold continuation lines, then read card by card
  const lines = text.replace(/\r\n/g, '\n').replace(/\n[ \t]/g, '').split('\n');
  const out: Draft[] = [];
  let d: (Draft & { tel: string[]; mail: string[] }) | null = null;
  for (const line of lines) {
    const c = line.indexOf(':');
    if (c < 0) continue;
    const key = line.slice(0, c), val = unescapeV(line.slice(c + 1).trim());
    const prop = key.split(';')[0].split('.').pop()!.toUpperCase();
    if (prop === 'BEGIN' && /vcard/i.test(val)) { d = { name: '', tel: [], mail: [], urls: [], partial: [] }; continue; }
    if (!d) continue;
    if (prop === 'END') {
      const name = d.name || d.nick || d.mail[0] || d.org || '';
      out.push({ ...d, name, phone: d.tel[0], email: d.mail[0] });
      d = null;
    } else if (prop === 'FN') d.name = val;
    else if (prop === 'N' && !d.name) d.name = val.split(';').slice(0, 3).reverse().filter(Boolean).join(' ').trim();
    else if (prop === 'NICKNAME') d.nick = val;
    else if (prop === 'TEL') d.tel.push(val);
    else if (prop === 'EMAIL') d.mail.push(val);
    else if (prop === 'BDAY') { d.bday = toDate(val); if (!d.bday && val) d.partial!.push(`Birthday: ${val.replace(/^--/, '')}`); }
    else if (prop === 'ANNIVERSARY') d.anniv = toDate(val);
    else if (prop === 'GENDER') d.gender = GENDERS[val.split(';')[0].toLowerCase()] || '';
    else if (prop === 'TITLE') d.title = val;
    else if (prop === 'ORG') d.org = val.split(';').filter(Boolean).join(', ');
    else if (prop === 'URL') d.urls!.push(val);
    else if (prop === 'NOTE') d.notes = val;
  }
  return out;
}

const key = (r: any) => [String(r.name || '').trim().toLowerCase(), String(r.phone || '').replace(/\D/g, ''), String(r.email || '').trim().toLowerCase()].join('|');

/** Contacts from a Google Contacts export, minus any already saved (same name, phone and email). */
export function importContacts(text: string, existing: any[]) {
  const drafts = /BEGIN:VCARD/i.test(text) ? fromVCard(text) : fromCSV(text);
  const seen = new Set(existing.map(key));
  const base = Date.now();
  const rows: any[] = [];
  let dupes = 0;
  drafts.filter((d) => d.name.trim()).forEach((d, i) => {
    const r = toRow(d, base + i);
    if (seen.has(key(r))) { dupes++; return; }
    seen.add(key(r));
    rows.push(r);
  });
  return { rows, dupes, skipped: drafts.length - rows.length - dupes };
}

/* ---------- Export ---------- */

const fullPhone = (c: any) => (c.phone ? `${c.cc || ''} ${c.phone}`.trim() : '');
const linkOf = (c: any, k: string) => (c[k] ? linkField(k).tpl.replace('{v}', encodeURIComponent(c[k])) : '');
const extraNotes = (c: any) =>
  [c.notes, c.rel?.length && `Relation: ${c.rel}`, c.prel?.length && `Professional relation: ${c.prel}`, c.metOnline && `First met online: ${c.metOnline}`, c.met && `First met in person: ${c.met}`, c.last && `Last contacted: ${c.last}`, c.died && `Death anniversary: ${c.died}`,
    [c.bcity, c.bstate, c.bcountry].filter(Boolean).length && `Born in: ${[c.bcity, c.bstate, c.bcountry].filter(Boolean).join(', ')}`, [c.lcity, c.lstate, c.lcountry].filter(Boolean).length && `Living in: ${[c.lcity, c.lstate, c.lcountry].filter(Boolean).join(', ')}`]
    .filter(Boolean).join('\n');

const csvCell = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** Google CSV, the format Google Contacts exports and imports. */
export function contactsToCSV(cs: any[]) {
  const head = ['First Name', 'Last Name', 'Nickname', 'Birthday', 'Gender', 'Notes', 'Labels', 'E-mail 1 - Label', 'E-mail 1 - Value', 'Phone 1 - Label', 'Phone 1 - Value',
    'Organization Title', 'Website 1 - Label', 'Website 1 - Value', 'Website 2 - Label', 'Website 2 - Value', 'Website 3 - Label', 'Website 3 - Value', 'Event 1 - Label', 'Event 1 - Value'];
  const rows = cs.map((c) => {
    const parts = String(c.name || '').trim().split(/\s+/);
    const last = parts.length > 1 ? parts.pop()! : '';
    const sites = [['LinkedIn', linkOf(c, 'li')], ['Instagram', linkOf(c, 'ig')], ['X', linkOf(c, 'x')]];
    return [parts.join(' '), last, c.nick || '', c.bday || '', c.gender || '', extraNotes(c), '* myContacts', c.email ? '* Other' : '', c.email || '', c.phone ? 'Mobile' : '', fullPhone(c),
      [].concat(c.desig || []).join(', '), ...sites.flatMap(([l, u]) => (u ? [l, u] : ['', ''])), c.anniv ? 'Anniversary' : '', c.anniv || ''];
  });
  return [head, ...rows].map((r) => r.map((v) => csvCell(String(v ?? ''))).join(',')).join('\r\n');
}

const vEsc = (v: string) => String(v).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');

/** vCard 3.0, which Google Contacts, iPhone and Android all import. */
export function contactsToVCard(cs: any[]) {
  return cs.map((c) => {
    const parts = String(c.name || '').trim().split(/\s+/);
    const last = parts.length > 1 ? parts.pop()! : '';
    const l = ['BEGIN:VCARD', 'VERSION:3.0', `FN:${vEsc(c.name || '')}`, `N:${vEsc(last)};${vEsc(parts.join(' '))};;;`];
    if (c.nick) l.push(`NICKNAME:${vEsc(c.nick)}`);
    if (c.phone) l.push(`TEL;TYPE=CELL:${fullPhone(c)}`);
    if (c.email) l.push(`EMAIL;TYPE=INTERNET:${c.email}`);
    if (c.bday) l.push(`BDAY:${c.bday}`);
    if (c.anniv) l.push(`X-ANNIVERSARY:${c.anniv}`);
    if ([].concat(c.desig || []).length) l.push(`TITLE:${vEsc([].concat(c.desig || []).join(', '))}`);
    ['li', 'ig', 'x'].forEach((k) => { const u = linkOf(c, k); if (u) l.push(`URL:${u}`); });
    const n = extraNotes(c);
    if (n) l.push(`NOTE:${vEsc(n)}`);
    l.push('END:VCARD');
    return l.join('\r\n');
  }).join('\r\n');
}

/** Save text as a file in the browser. */
export function downloadText(text: string, name: string, type: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/* ---------- Import with review: contacts you already have ---------- */

export type ImportAction = 'merge' | 'replace' | 'both' | 'skip';
export type ImportMatch = { incoming: any; existing: any; why: string; adds: string[]; differs: string[] };

const digits10 = (v: any) => String(v || '').replace(/\D/g, '').slice(-10);
const low = (v: any) => String(v || '').trim().toLowerCase();
// the details an import can bring (the app's own fields — relation, dates met, business… — are never touched)
const IMPORTED = ['name', 'nick', 'phone', 'cc', 'email', 'bday', 'anniv', 'gender', 'desig', 'li', 'ig', 'x', 'notes'];
const empty = (v: any) => v == null || String(v).trim() === '';

/**
 * Reads an import and sorts it: new contacts, ones you already have with nothing new (skipped), and matches — same
 * phone, email or name — that bring new or different details, for you to decide (merge, replace, keep both or skip).
 */
export function analyzeImport(text: string, existing: any[]) {
  const drafts = /BEGIN:VCARD/i.test(text) ? fromVCard(text) : fromCSV(text);
  const base = Date.now();
  const fresh: any[] = [], matches: ImportMatch[] = [];
  let same = 0, skipped = 0;
  const seen = new Set<string>();
  drafts.forEach((d, i) => {
    if (!d.name.trim()) { skipped++; return; }
    const r = toRow(d, base + i);
    if (seen.has(key(r))) { same++; return; } // twice in the same file
    seen.add(key(r));
    const byPhone = digits10(r.phone) && existing.find((c) => digits10(c.phone) === digits10(r.phone));
    const byMail = !byPhone && low(r.email) && existing.find((c) => low(c.email) === low(r.email));
    const byName = !byPhone && !byMail && existing.find((c) => low(c.name) === low(r.name));
    const hit = byPhone || byMail || byName;
    if (!hit) { fresh.push(r); return; }
    // the country code only counts along with its phone number
    const adds = IMPORTED.filter((k) => k !== 'cc' && !empty(r[k]) && empty(hit[k]));
    const differs = IMPORTED.filter((k) => k !== 'cc' && !empty(r[k]) && !empty(hit[k]) && low(r[k]) !== low(hit[k]) && !(k === 'phone' && digits10(r[k]) === digits10(hit[k])));
    if (!adds.length && !differs.length) { same++; return; }
    matches.push({ incoming: r, existing: hit, why: byPhone ? 'same phone' : byMail ? 'same email' : 'same name', adds, differs });
  });
  return { fresh, matches, same, skipped };
}

/** The contacts list after an import: new ones added, and each match handled as chosen. */
export function applyImport(existing: any[], fresh: any[], matches: ImportMatch[], choice: (m: ImportMatch) => ImportAction) {
  const out = existing.map((c) => ({ ...c }));
  const now = new Date().toISOString();
  matches.forEach((m) => {
    const a = choice(m);
    if (a === 'skip') return;
    if (a === 'both') { fresh = [...fresh, m.incoming]; return; }
    const c = out.find((x) => x.id === m.existing.id);
    if (!c) return;
    IMPORTED.forEach((k) => {
      const v = m.incoming[k];
      if (empty(v) || k === 'cc') return;
      if (k === 'phone' && (a === 'replace' || empty(c.phone)) && !empty(m.incoming.cc)) c.cc = m.incoming.cc;
      if (k === 'notes') { if (!low(c.notes).includes(low(v))) c.notes = [c.notes, v].filter((x) => !empty(x)).join('\n'); return; }
      if (a === 'replace' || empty(c[k])) c[k] = v;
    });
    c.edited = now;
  });
  return [...out, ...fresh];
}
