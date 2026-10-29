/**
 * 📦 Google Takeout (Google Photos) zips: the photos in them, each with its album and its metadata sidecar (.json), read
 * one file at a time so multi-GB exports never sit in memory. A split export (takeout-001.zip, -002.zip…) is read as
 * one: a photo's sidecar can be in another part.
 */
import type { FileEntry } from '@zip.js/zip.js';

export type TakeoutPhoto = {
  key: string; // "<album>/<file name>", remembered on the imported photo so importing again skips it
  album: string;
  name: string;
  type: string;
  entry: FileEntry;
  meta?: FileEntry;
};
export type TakeoutMeta = { date?: string; caption: string; tags: string[] };

const IMG: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', avif: 'image/avif', heic: 'image/heic', heif: 'image/heif' };
const VIDEO = /\.(mp4|mov|m4v|3gp|avi|mkv|webm|mts|m2ts|wmv)$/i;
// Google's per-year folders ("Photos from 2019", in a few languages) aren't albums of your own
const YEAR_DIR = /^(photos from|fotos (de|von|van|del)|photos de|foto dal)\s+\d{4}$/i;
export const TAKEOUT_ALBUM = 'Google Photos';

const ext = (n: string) => (n.match(/\.([^.]+)$/)?.[1] || '').toLowerCase();

/** Every photo in the zips (videos are counted, not listed); `close` releases the zips afterwards. */
export async function readTakeout(files: File[]) {
  const zip = await import('@zip.js/zip.js');
  zip.configure({ useWebWorkers: false });
  const readers = files.map((f) => new zip.ZipReader(new zip.BlobReader(f)));
  const entries = (await Promise.all(readers.map((r) => r.getEntries()))).flat().filter((e): e is FileEntry => !e.directory);
  // sidecars by folder, so each photo looks only next to itself
  const jsons = new Map<string, FileEntry[]>();
  const media: FileEntry[] = [];
  let videos = 0;
  for (const e of entries) {
    const n = e.filename;
    if (/\.json$/i.test(n)) { const d = n.slice(0, n.lastIndexOf('/') + 1); jsons.set(d, [...(jsons.get(d) || []), e]); }
    else if (IMG[ext(n)]) media.push(e);
    else if (VIDEO.test(n)) videos++;
  }
  const photos: TakeoutPhoto[] = media.map((e) => {
    const parts = e.filename.split('/').filter(Boolean);
    const name = parts.pop()!;
    // "Takeout/Google Photos/<album>/<file>": the folders after the Google Photos one name the album
    const inner = parts[0] === 'Takeout' ? parts.slice(2) : parts.slice(1);
    const dir = inner.join(' / ');
    const album = !dir || YEAR_DIR.test(dir) ? TAKEOUT_ALBUM : dir;
    return { key: `${album}/${name}`, album, name, type: IMG[ext(name)], entry: e, meta: sidecar(jsons.get(e.filename.slice(0, e.filename.lastIndexOf('/') + 1)) || [], name) };
  });
  // a photo in an album is also in its year folder: keep the album's copy
  photos.sort((a, b) => Number(a.album === TAKEOUT_ALBUM) - Number(b.album === TAKEOUT_ALBUM));
  const seen = new Set<string>();
  const unique = photos.filter((p) => {
    const id = `${p.name}|${p.entry.uncompressedSize}`;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
  return { photos: unique, videos, close: () => Promise.all(readers.map((r) => r.close().catch(() => {}))) };
}

/**
 * The sidecar of `name` among a folder's .json files. Google writes "<name>.json" or "<name>.supplemental-metadata.json",
 * cut short for long names ("IMG_20190101_123456789.jpg.supplemental-met.json"); "-edited" copies share the original's;
 * and "IMG(1).jpg" has "IMG.jpg(1).json".
 */
function sidecar(list: FileEntry[], name: string): FileEntry | undefined {
  const base = name.replace(/-edited(?=\.[^.]+$)/i, '');
  const dup = base.match(/^(.*)\((\d+)\)(\.[^.]+)$/);
  const stem = dup ? dup[1] + dup[3] : base, n = dup ? `(${dup[2]})` : '';
  const full = `${stem}.supplemental-metadata`;
  let best: FileEntry | undefined, score = 0;
  for (const e of list) {
    let s = e.filename.slice(e.filename.lastIndexOf('/') + 1).replace(/\.json$/i, '');
    if (n) { if (!s.endsWith(n)) continue; s = s.slice(0, -n.length); }
    const sc = s === stem ? 3 : s === full ? 3 : full.startsWith(s) && s.length >= Math.min(stem.length, 30) ? 2 : 0;
    if (sc > score) { best = e; score = sc; }
  }
  return best;
}

/** Date taken (local day), description and the people tagged in Google Photos, from a sidecar. */
export async function readMeta(p: TakeoutPhoto): Promise<TakeoutMeta> {
  const out: TakeoutMeta = { caption: '', tags: [] };
  if (!p.meta) return out;
  try {
    const { TextWriter } = await import('@zip.js/zip.js');
    const j = JSON.parse(await p.meta.getData!(new TextWriter()));
    const ts = +(j.photoTakenTime?.timestamp || j.creationTime?.timestamp || 0);
    if (ts) { const d = new Date(ts * 1000); out.date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
    out.caption = String(j.description || '').trim();
    out.tags = [...new Set<string>((Array.isArray(j.people) ? j.people : []).map((x: any) => String(x?.name || '').trim()).filter(Boolean))];
  } catch {}
  return out;
}

/** The photo itself, as a File (for shrinking like any upload). */
export async function photoFile(p: TakeoutPhoto): Promise<File> {
  const { BlobWriter } = await import('@zip.js/zip.js');
  const blob: Blob = await p.entry.getData!(new BlobWriter(p.type));
  return new File([blob], p.name, { type: p.type, lastModified: p.entry.lastModDate?.getTime() });
}
