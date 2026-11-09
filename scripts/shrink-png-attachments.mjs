#!/usr/bin/env node
/**
 * Shrinks the PNG photos stored in Supabase (user_files, store 'att') to WebP: transparency kept, a fraction of the size.
 * New uploads are already saved this way (lib/store.tsx shrinkImage); this does the ones saved before.
 *
 *   node scripts/shrink-png-attachments.mjs --sample 20            dry run on 20 photos: how much they'd shrink (changes nothing)
 *   node scripts/shrink-png-attachments.mjs --apply --backup <dir>  converts them all; every original is written to <dir> first
 *
 * Talks to the linked project through the Supabase CLI (npx supabase db query --linked), like the app's migrations.
 * A photo is only replaced when its WebP is at least 10% smaller. To undo one: put its original back from the backup.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import sharp from 'sharp';

const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const apply = flag('--apply');
const sample = +(opt('--sample') || 0);
const backup = opt('--backup');
if (apply && !backup) { console.error('--apply needs --backup <dir> (every original is saved there first)'); process.exit(1); }

const tmp = mkdtempSync(join(tmpdir(), 'shrink-png-'));
let q = 0;
/** Runs SQL on the linked project, returning its rows. */
function sql(text) {
  const f = join(tmp, `q${q++}.sql`);
  writeFileSync(f, text);
  const out = execFileSync('npx', ['supabase', 'db', 'query', '--linked', '-f', f, '--output-format', 'json'], { maxBuffer: 1 << 30, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  return JSON.parse(out.slice(out.indexOf('{'))).rows || [];
}
const lit = (s) => `'${String(s).replace(/'/g, "''")}'`;

const ids = sql(`select user_id, id, length(value->>'data') as n from user_files where store = 'att' and value->>'data' like 'data:image/png%' order by id`);
const todo = sample ? ids.slice(0, sample) : ids;
console.log(`${ids.length} PNG photos stored; ${apply ? 'converting' : 'trying'} ${todo.length}${apply ? '' : ' (dry run: nothing is changed)'}`);

let before = 0, after = 0, done = 0, kept = 0;
for (let i = 0; i < todo.length; i += 8) {
  const part = todo.slice(i, i + 8);
  const rows = sql(`select user_id, id, value->>'data' as data from user_files where store = 'att' and (user_id, id) in (${part.map((r) => `(${lit(r.user_id)}::uuid, ${lit(r.id)})`).join(', ')})`);
  const updates = [];
  for (const r of rows) {
    const png = Buffer.from(String(r.data).split(',')[1] || '', 'base64');
    if (!png.length) continue;
    let webp;
    try { webp = await sharp(png).webp({ quality: 85, alphaQuality: 90 }).toBuffer(); } catch { kept++; continue; }
    const url = `data:image/webp;base64,${webp.toString('base64')}`;
    before += r.data.length;
    if (url.length > r.data.length * 0.9) { after += r.data.length; kept++; continue; }
    after += url.length;
    if (apply) {
      const dir = join(backup, r.user_id);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, `${r.id}.png`), png);
      updates.push(`update user_files set value = jsonb_set(value, '{data}', to_jsonb(${lit(url)}::text)), updated_at = now() where store = 'att' and user_id = ${lit(r.user_id)}::uuid and id = ${lit(r.id)} and value->>'data' like 'data:image/png%';`);
    }
    done++;
  }
  if (apply && updates.length) sql(updates.join('\n'));
  process.stdout.write(`\r${Math.min(i + 8, todo.length)} / ${todo.length}   ${(before / 1048576).toFixed(1)} MB → ${(after / 1048576).toFixed(1)} MB`);
}
console.log(`\n${done} ${apply ? 'converted' : 'would shrink'}, ${kept} left as they are. ${(before / 1048576).toFixed(1)} MB → ${(after / 1048576).toFixed(1)} MB${apply ? `; originals in ${backup}` : ''}`);
