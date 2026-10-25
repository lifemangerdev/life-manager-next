/*
 * The app's login check. Only a PBKDF2 fingerprint of "phone:password" is kept here, never the phone number or password
 * themselves, so they can't be read from the code (it's public on GitHub and shipped to every browser).
 * This is a convenience lock, not real security: someone with this code could still guess passwords offline.
 * To change the login, run:  node scripts/login-hash.mjs <phone> <password>  and paste its output below.
 */
const LOGIN_SALT = '7968590cc6f351e157f2063876cfd5e1';
const LOGIN_HASH = 'c0615e54b7dde03d1814fbc8b439c078e217ffe9f6c03ab73c496847e218bc78';
const ITERATIONS = 210000;

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

export async function isValidLogin(phone: string, password: string) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(`${phone.replace(/\D/g, '')}:${password}`), 'PBKDF2', false, ['deriveBits']);
  const salt = new Uint8Array(LOGIN_SALT.match(/../g)!.map((h) => parseInt(h, 16)));
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS }, key, 256);
  return hex(bits) === LOGIN_HASH;
}
