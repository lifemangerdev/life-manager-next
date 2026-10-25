// Makes the LOGIN_SALT / LOGIN_HASH lines for lib/auth.ts:  node scripts/login-hash.mjs <phone> <password>
import { pbkdf2Sync, randomBytes } from 'node:crypto';
const [phone, password] = process.argv.slice(2);
if (!phone || !password) { console.error('usage: node scripts/login-hash.mjs <phone> <password>'); process.exit(1); }
const salt = randomBytes(16);
const hash = pbkdf2Sync(`${phone.replace(/\D/g, '')}:${password}`, salt, 210000, 32, 'sha256');
console.log(`const LOGIN_SALT = '${salt.toString('hex')}';\nconst LOGIN_HASH = '${hash.toString('hex')}';`);
