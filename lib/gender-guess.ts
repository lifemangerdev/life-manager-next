/* ---------- A gender suggestion from a contact's name and photo: both are checked in this browser, nothing is sent anywhere ---------- */

const BASE = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.13';
// below this confidence no suggestion is made
const MIN_PROB = 0.7;

let ready: Promise<any> | null = null;

/** Loads the face-api script and its face + gender models once (about 7 MB, needs the internet the first time). */
function load(): Promise<any> {
  if (!ready) {
    ready = new Promise<any>((res, rej) => {
      const w = window as any;
      if (w.faceapi) return res(w.faceapi);
      const s = document.createElement('script');
      s.src = `${BASE}/dist/face-api.js`;
      // only this exact file runs, even if the CDN is ever tampered with
      s.integrity = 'sha384-5SEinnOIOK1Nl6bzEIWwfXWMg4EaJhN2bXKgrjYC0Bq+fYNZHwhD3ntM92lTHnfL';
      s.crossOrigin = 'anonymous';
      s.async = true;
      s.onload = () => (w.faceapi ? res(w.faceapi) : rej(new Error('face-api did not load')));
      s.onerror = () => rej(new Error('face-api did not load'));
      document.head.appendChild(s);
    })
      .then(async (fa) => {
        await fa.nets.ssdMobilenetv1.loadFromUri(`${BASE}/model`);
        await fa.nets.ageGenderNet.loadFromUri(`${BASE}/model`);
        return fa;
      })
      .catch((e) => { ready = null; throw e; });
  }
  return ready;
}

/** The photo on a wider grey canvas: the detector misses faces that fill the whole frame, as in most profile photos. */
const padded = (im: HTMLImageElement, k = 0.5) => {
  const c = document.createElement('canvas');
  c.width = Math.round(im.width * (1 + 2 * k));
  c.height = Math.round(im.height * (1 + 2 * k));
  const g = c.getContext('2d')!;
  g.fillStyle = '#808080';
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(im, im.width * k, im.height * k);
  return c;
};

const toImage = (src: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => res(im);
    im.onerror = rej;
    im.src = src;
  });

/**
 * 'Male' / 'Female' with how sure the model is, or null when there's no clear single face or it isn't sure enough.
 * `photo` is a chosen / pasted file or a photo link (links from sites that block this simply give no suggestion).
 */
export async function guessFromPhoto(photo: File | string): Promise<{ gender: 'Male' | 'Female'; prob: number } | null> {
  const fa = await load();
  const url = typeof photo === 'string' ? photo : URL.createObjectURL(photo);
  try {
    const im = await toImage(url);
    const opts = new fa.SsdMobilenetv1Options({ minConfidence: 0.5 });
    const r = (await fa.detectSingleFace(im, opts).withAgeAndGender()) || (await fa.detectSingleFace(padded(im), opts).withAgeAndGender());
    if (!r || r.genderProbability < MIN_PROB) return null;
    return { gender: r.gender === 'female' ? 'Female' : 'Male', prob: r.genderProbability };
  } finally {
    if (typeof photo !== 'string') URL.revokeObjectURL(url);
  }
}

/* ---------- From the name: a title (Mr, Smt…) decides it, else the first name looked up in a list of ~32,000 names ---------- */

const NAMES_URL = 'https://cdn.jsdelivr.net/npm/gender-detection-from-name@1.11.5/names/en.js';
const TITLES: Record<string, 'Male' | 'Female'> = {
  mr: 'Male', shri: 'Male', sri: 'Male', shree: 'Male', master: 'Male', sir: 'Male',
  mrs: 'Female', ms: 'Female', miss: 'Female', smt: 'Female', kumari: 'Female', km: 'Female', madam: 'Female',
};
// skipped before the first name; they don't tell the gender
const NEUTRAL = new Set(['dr', 'prof', 'er', 'adv', 'ca', 'col', 'capt', 'lt', 'late']);

let names: Promise<Map<string, 'Male' | 'Female'>> | null = null;
const loadNames = () =>
  (names ||= fetch(NAMES_URL)
    .then((r) => { if (!r.ok) throw new Error('names did not load'); return r.text(); })
    .then((t) => new Map([...t.matchAll(/\['([^']+)',\s*'(male|female)'\]/g)].map((m) => [m[1], m[2] === 'female' ? 'Female' : 'Male'] as [string, 'Male' | 'Female'])))
    .catch((e) => { names = null; throw e; }));

/** 'Male' / 'Female' from the name, saying whether a title or the first name decided it; null when it doesn't tell. */
export async function guessFromName(full: string): Promise<{ gender: 'Male' | 'Female'; by: 'title' | 'name' } | null> {
  const words = full.toLowerCase().replace(/[^a-z\s.'-]/g, ' ').split(/[\s.]+/).filter(Boolean);
  let i = 0;
  for (; i < words.length; i++) {
    if (TITLES[words[i]]) return { gender: TITLES[words[i]], by: 'title' };
    if (!NEUTRAL.has(words[i])) break;
  }
  const first = words[i];
  if (!first || first.length < 2) return null;
  const g = (await loadNames()).get(first);
  return g ? { gender: g, by: 'name' } : null;
}

export type GenderGuess =
  | { gender: 'Male' | 'Female'; why: string }
  | { conflict: true; name: 'Male' | 'Female'; photo: 'Male' | 'Female' }
  | null;

/** Name and photo together: they agree → suggested; only one tells → that one; they disagree → no suggestion. */
export async function guessGender(name: string, photo: File | string | null): Promise<GenderGuess> {
  const [n, p] = await Promise.all([
    name.trim() ? guessFromName(name).catch(() => null) : null,
    photo ? guessFromPhoto(photo).catch(() => null) : null,
  ]);
  if (n?.by === 'title') return { gender: n.gender, why: 'from the title in the name' };
  if (n && p) return n.gender === p.gender ? { gender: n.gender, why: `from the name and photo (${Math.round(p.prob * 100)}% sure)` } : { conflict: true, name: n.gender, photo: p.gender };
  if (n) return { gender: n.gender, why: 'from the first name' };
  if (p) return { gender: p.gender, why: `from the photo (${Math.round(p.prob * 100)}% sure)` };
  return null;
}
