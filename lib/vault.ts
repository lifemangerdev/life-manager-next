/*
 * 🔐 Encryption of passwords and ID numbers, done in this browser: the server and backups only ever hold the scrambled text.
 * A random data key encrypts the values (AES-GCM). It's stored wrapped twice, once by your passphrase and once by a
 * recovery code (each stretched with PBKDF2), so a passphrase can change without re-encrypting, and neither is ever stored.
 */
const PREFIX = 'enc1:';
const ITERATIONS = 600_000;

/** Which fields of which lists are encrypted. */
export const SEALED: Record<string, string[]> = { pw: ['pw'], adh: ['no'], pan: ['no'], vid: ['no'], dlc: ['no'], psp: ['no'], cdoc: ['no'], bcert: ['no'] };

export type VaultMeta = { v: 1; iter: number; salt: string; wrap: string; rsalt: string; rwrap: string };

export const isSealed = (v: any) => typeof v === 'string' && v.startsWith(PREFIX);

const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer)));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));

async function stretch(secret: string, salt: Uint8Array, iter: number) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: iter }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function encryptBytes(key: CryptoKey, bytes: Uint8Array) {
  const iv = random(12);
  return `${b64(iv)}.${b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, bytes as BufferSource))}`;
}
async function decryptBytes(key: CryptoKey, text: string) {
  const [iv, data] = text.split('.');
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) as BufferSource }, key, unb64(data) as BufferSource));
}
const importData = (raw: Uint8Array) => crypto.subtle.importKey('raw', raw as BufferSource, 'AES-GCM', true, ['encrypt', 'decrypt']);

/** Normalises what's typed: a recovery code works with or without its dashes and in either case. */
const cleanCode = (s: string) => s.replace(/[\s-]/g, '').toUpperCase();

/** A recovery code people can write down: 25 characters without look-alikes, about 125 bits. */
function newRecoveryCode() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const chars = [...random(25)].map((x) => abc[x % abc.length]).join('');
  return chars.match(/.{5}/g)!.join('-');
}

async function wrapWith(secret: string, raw: Uint8Array, iter: number) {
  const salt = random(16);
  return { salt: b64(salt), wrap: await encryptBytes(await stretch(secret, salt, iter), raw) };
}

/** Starts encryption: a new data key, stored wrapped by the passphrase and by a new recovery code. */
export async function createVault(passphrase: string, iter = ITERATIONS) {
  const raw = random(32), recovery = newRecoveryCode();
  const p = await wrapWith(passphrase, raw, iter), r = await wrapWith(cleanCode(recovery), raw, iter);
  const meta: VaultMeta = { v: 1, iter, salt: p.salt, wrap: p.wrap, rsalt: r.salt, rwrap: r.wrap };
  return { meta, key: await importData(raw), recovery };
}

/** The data key from a passphrase or the recovery code; null when it's neither. */
export async function unlockVault(meta: VaultMeta, secret: string) {
  for (const [salt, wrap, s] of [[meta.salt, meta.wrap, secret], [meta.rsalt, meta.rwrap, cleanCode(secret)]]) {
    try { return await importData(await decryptBytes(await stretch(s, unb64(salt), meta.iter), wrap)); } catch {}
  }
  return null;
}

/** A new passphrase for the same data key (nothing needs re-encrypting; the recovery code stays valid). */
export async function rewrapVault(meta: VaultMeta, key: CryptoKey, passphrase: string): Promise<VaultMeta> {
  const raw = new Uint8Array(await crypto.subtle.exportKey('raw', key));
  const p = await wrapWith(passphrase, raw, meta.iter);
  return { ...meta, salt: p.salt, wrap: p.wrap };
}

export const sealValue = async (key: CryptoKey, v: any) => (v === '' || v == null || isSealed(v) ? v : PREFIX + await encryptBytes(key, new TextEncoder().encode(String(v))));
/** The plain value, or the sealed text unchanged when this key can't open it (e.g. a backup from another account). */
export const openValue = async (key: CryptoKey, v: any) => {
  if (!isSealed(v)) return v;
  try { return new TextDecoder().decode(await decryptBytes(key, v.slice(PREFIX.length))); } catch { return v; }
};

/** Whether a list still holds a value that isn't encrypted. */
export const hasPlain = (k: string, rows: any): boolean => Array.isArray(rows) && (k === '_trash'
  ? rows.some((entry: any) => hasPlain(entry.section, [entry.row]) || (entry.changes || []).some((c: any) => (c.before && hasPlain(c.key, [c.before])) || (c.after && hasPlain(c.key, [c.after]))))
  : !!SEALED[k] && rows.some((r: any) => r && SEALED[k].some((n) => r[n] !== '' && r[n] != null && !isSealed(r[n]))));

const mapRows = async (k: string, rows: any, fn: (v: any) => Promise<any>) => {
  if (k === '_trash' && Array.isArray(rows)) return Promise.all(rows.map(async (entry: any) => ({
    ...entry, row: (await mapRows(entry.section, [entry.row], fn))[0],
    ...(entry.changes ? { changes: await Promise.all(entry.changes.map(async (c: any) => ({ ...c,
      ...(c.before ? { before: (await mapRows(c.key, [c.before], fn))[0] } : {}),
      ...(c.after ? { after: (await mapRows(c.key, [c.after], fn))[0] } : {}),
    }))) } : {}),
  })));
  if (!SEALED[k] || !Array.isArray(rows)) return rows;
  return Promise.all(rows.map(async (r: any) => {
    const out = { ...r };
    for (const n of SEALED[k]) if (n in out) out[n] = await fn(out[n]);
    return out;
  }));
};
export const sealRows = (key: CryptoKey, k: string, rows: any) => mapRows(k, rows, (v) => sealValue(key, v));
export const openRows = (key: CryptoKey, k: string, rows: any) => mapRows(k, rows, (v) => openValue(key, v));

/** Every encrypted list of a whole data object sealed (or opened). */
export async function mapSections(s: any, fn: (k: string, rows: any) => Promise<any>) {
  const out = { ...s };
  for (const k of [...Object.keys(SEALED), '_trash']) if (k in out) out[k] = await fn(k, out[k]);
  return out;
}
