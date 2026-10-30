/*
 * 🔗 Sharing a view: a snapshot encrypted here with a secret code, so what's stored can't be read without it.
 * The link holds only an id (after the #, so it isn't sent to the server when opened); the code is passed on separately.
 */
const ITERATIONS = 600_000;
export const MAX_SHARE_CHARS = 7_500_000;
export type ShareBox = { v: 1; iter: number; salt: string; iv: string; ct: string };

const b64 = (b: ArrayBuffer | Uint8Array) => { const u = new Uint8Array(b as ArrayBuffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const random = (n: number) => crypto.getRandomValues(new Uint8Array(n));
const cleanCode = (s: string) => s.replace(/[\s-]/g, '').toUpperCase();

/** A code to read out or send: 12 characters without look-alikes, about 60 bits. */
export function newShareCode() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return [...random(12)].map((x) => abc[x % abc.length]).join('').match(/.{4}/g)!.join('-');
}
/** A link's id: long enough that it can't be guessed. */
export const newShareId = () => [...random(16)].map((x) => x.toString(16).padStart(2, '0')).join('');

async function keyFrom(code: string, salt: Uint8Array, iter: number) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(cleanCode(code)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations: iter }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function sealShare(content: { title: string; html: string; at: string }, code: string, iter = ITERATIONS): Promise<string> {
  const salt = random(16), iv = random(12);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, await keyFrom(code, salt, iter), new TextEncoder().encode(JSON.stringify(content)));
  const box: ShareBox = { v: 1, iter, salt: b64(salt), iv: b64(iv), ct: b64(ct) };
  return JSON.stringify(box);
}
/** The snapshot, or null when the code is wrong. */
export async function openShare(sealed: string, code: string): Promise<{ title: string; html: string; at: string } | null> {
  try {
    const b: ShareBox = JSON.parse(sealed);
    // a stored file can't make a phone do unreasonable work
    if (!(b.iter >= 100 && b.iter <= 2_000_000)) return null;
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(b.iv) as BufferSource }, await keyFrom(code, unb64(b.salt), b.iter), unb64(b.ct) as BufferSource);
    return JSON.parse(new TextDecoder().decode(plain));
  } catch { return null; }
}

// pages never shared: logins and identity documents, even masked
export const NEVER_SHARED = ['lists:pw', 'docs:x'];
