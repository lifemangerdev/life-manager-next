/*
 * 🗣️ Alexa: talk to your Life Manager data ("Alexa, ask Life Manager how much I spent on food this week", "…add a task to
 * call the plumber tomorrow"). This is the part with no server or network: the pairing code, what can be written by
 * voice, turning Claude's proposed change into the new data, and checking that a request really came from Amazon.
 *
 * Pairing: an Echo is linked to an account by a 6-digit code Alexa reads out the first time (worked out from the Alexa
 * user's id and a server secret, so nothing is stored for it); saved in Settings › Alexa, it lets that Echo use this
 * account's data. Every change is read back first and saved only after "yes".
 */
import { createHmac, createVerify, X509Certificate } from 'node:crypto';
import { rootCertificates } from 'node:tls';
import { C } from './config';

/** The 6-digit code an Alexa user links with (the same every time for the same Echo account). */
export function linkCode(alexaUserId: string, secret: string): string {
  const h = createHmac('sha256', secret).update(`alexa:${alexaUserId}`).digest();
  return String(h.readUInt32BE(0) % 1_000_000).padStart(6, '0');
}

/** What can be added or changed by voice: everyday lists (nothing secret: no logins, cards or ID documents). */
export const VOICE_LISTS = ['todo', 'exp', 'inc', 'hab', 'ev', 'goal', 'note', 'jr', 'meal', 'water', 'word', 'idea', 'con', 'bud', 'qt', 'plc', 'sch'];
const NEVER = new Set(['pw', 'cvv', 'card', 'acc', 'pin', 'no', 'password', 'photo', 'logo', 'att', 'pics', 'cert']);

/** Each voice list's fields, for Claude: name, label, kind and choices ("status: Status (Not started | In progress | Completed)"). */
export function voiceSchema(): string {
  return VOICE_LISTS.filter((k) => C[k]).map((k) => {
    const fs = C[k].f.filter((f) => !NEVER.has(f.n) && !f.mask && f.t !== 'file' && f.t !== 'password' && !f.derive && !f.hide);
    return `${k}: ` + fs.map((f) => `${f.n}${f.t && f.t !== 'text' ? `<${f.t}>` : ''}${f.o?.length ? ` (${f.o.slice(0, 8).join(' | ')})` : ''}`).join(', ');
  }).join('\n');
}

export type VoiceAction = { op: 'add' | 'update'; section: string; id?: number; fields: Record<string, any>; say: string };

/** A proposed change, checked: a voice list, known fields only, nothing secret; an update names a row that exists. */
export function checkAction(a: any, S: Record<string, any>): VoiceAction | { error: string } {
  const section = String(a?.section || '');
  if (!VOICE_LISTS.includes(section) || !C[section]) return { error: `Can't change "${section}" by voice. Lists you can: ${VOICE_LISTS.join(', ')}.` };
  const known = new Set(C[section].f.filter((f) => !NEVER.has(f.n) && !f.mask && f.t !== 'file' && f.t !== 'password').map((f) => f.n));
  const fields = Object.fromEntries(Object.entries(a?.fields || {}).filter(([n]) => known.has(n)));
  if (!Object.keys(fields).length) return { error: `No known fields for ${section}. Its fields: ${[...known].join(', ')}.` };
  const op = a?.op === 'update' ? 'update' : 'add';
  if (op === 'update') {
    const rows = Array.isArray(S[section]) ? S[section] : [];
    if (!rows.some((r: any) => String(r?.id) === String(a?.id))) return { error: `No ${section} row with id ${a?.id}. Look it up with search_rows first.` };
  }
  return { op, section, id: op === 'update' ? Number(a.id) : undefined, fields, say: String(a?.say || '').slice(0, 300) };
}

/** The list after a confirmed change: a new row (with an id and when it was made), or a row's fields replaced. */
export function applyAction(rows: any[] | undefined, a: VoiceAction, now = new Date()): any[] {
  const list = Array.isArray(rows) ? rows.slice() : [];
  if (a.op === 'add') return [...list, { id: now.getTime(), ...a.fields, created: now.toISOString(), via: 'alexa' }];
  return list.map((r) => (String(r?.id) === String(a.id) ? { ...r, ...a.fields, edited: now.toISOString() } : r));
}

/** Text Alexa can say: no markdown, emoji or tables, and not too long. */
export function speakable(text: string, max = 600): string {
  const t = String(text || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^\s*(?:[-•*]|\d+[.)])\s+/gm, '')
    .replace(/[*_#`>|]/g, ' ')
    .replace(/\p{Extended_Pictographic}/gu, '')
    .replace(/\s*\n+\s*/g, '. ')
    .replace(/\s{2,}/g, ' ')
    .replace(/(\.\s*){2,}/g, '. ')
    .trim();
  return t.length > max ? t.slice(0, t.lastIndexOf(' ', max)) + '…' : t;
}

/* ---------- Is it really Amazon? (required of any Alexa endpoint that isn't on AWS Lambda) ---------- */

const certCache = new Map<string, X509Certificate[]>();

/** The signing certificate's address must be Amazon's (https, s3.amazonaws.com, under /echo.api/). */
export function goodCertUrl(u: string): boolean {
  try {
    const x = new URL(u);
    const path = new URL(x.pathname, 'https://x').pathname; // ../ resolved
    return x.protocol === 'https:' && x.hostname.toLowerCase() === 's3.amazonaws.com' && (!x.port || x.port === '443') && path.startsWith('/echo.api/');
  } catch { return false; }
}

const pems = (chain: string) => chain.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g) || [];

/** Checks a request's signature (Signature-256 over the raw body, by Amazon's echo-api certificate) and its time (≤150 s old). */
export async function verifyAlexa(headers: Headers, raw: string, now = Date.now(), fetchText: (u: string) => Promise<string> = async (u) => (await fetch(u)).text()): Promise<boolean> {
  const url = headers.get('signaturecertchainurl') || '', sig = headers.get('signature-256') || '';
  if (!url || !sig || !goodCertUrl(url)) return false;
  try {
    const ts = Date.parse(JSON.parse(raw)?.request?.timestamp || '');
    if (!ts || Math.abs(now - ts) > 150_000) return false;
  } catch { return false; }
  let chain = certCache.get(url);
  if (!chain) {
    chain = pems(await fetchText(url)).map((p) => new X509Certificate(p));
    if (!chain.length) return false;
    certCache.set(url, chain);
  }
  const leaf = chain[0];
  if (now < Date.parse(leaf.validFrom) || now > Date.parse(leaf.validTo)) return false;
  if (!String(leaf.subjectAltName || '').split(/,\s*/).includes('DNS:echo-api.amazon.com')) return false;
  // each certificate signed by the next, the last by a root this server trusts
  for (let i = 0; i < chain.length - 1; i++) if (!chain[i].verify(chain[i + 1].publicKey)) return false;
  const roots = rootCertificates.map((p) => { try { return new X509Certificate(p); } catch { return null; } }).filter(Boolean) as X509Certificate[];
  const top = chain[chain.length - 1];
  if (!roots.some((r) => top.checkIssued(r) && top.verify(r.publicKey)) && !roots.some((r) => r.fingerprint256 === top.fingerprint256)) return false;
  const v = createVerify('RSA-SHA256');
  v.update(raw);
  return v.verify(leaf.publicKey, sig, 'base64');
}

/** An Alexa reply: what's said, whether the mic stays open, and what's remembered for the next turn (a change waiting for yes). */
export const alexaReply = (text: string, end = false, session: Record<string, any> = {}, reprompt?: string) => ({
  version: '1.0',
  sessionAttributes: session,
  response: {
    outputSpeech: { type: 'PlainText', text: speakable(text) },
    ...(reprompt && !end ? { reprompt: { outputSpeech: { type: 'PlainText', text: speakable(reprompt) } } } : {}),
    shouldEndSession: end,
  },
});
