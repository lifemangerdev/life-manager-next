/* ---------- YouTube details for a pasted link (no API key needed) ----------
 * id from the link · thumbnail from i.ytimg.com · title + channel from oEmbed · length from a hidden IFrame player.
 */

/** The video id in a YouTube link (watch, youtu.be, shorts, embed, live), or ''. */
export function ytId(url: string) {
  const m = String(url || '').trim().match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : '';
}

export const ytThumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

/** Title and channel name, from YouTube's oEmbed (falling back to noembed.com, which allows browser requests). */
export async function ytInfo(url: string): Promise<{ title: string; author: string } | null> {
  const tries = [
    `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`,
    `https://noembed.com/embed?url=${encodeURIComponent(url)}`,
  ];
  for (const u of tries) {
    try {
      const r = await fetch(u);
      if (!r.ok) continue;
      const j = await r.json();
      if (j && j.title) return { title: String(j.title), author: String(j.author_name || '') };
    } catch {}
  }
  return null;
}

let api: Promise<any> | null = null;
const loadApi = () => {
  if (api) return api;
  api = new Promise((res, rej) => {
    const w = window as any;
    if (w.YT && w.YT.Player) return res(w.YT);
    const prev = w.onYouTubeIframeAPIReady;
    w.onYouTubeIframeAPIReady = () => { prev?.(); res(w.YT); };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { api = null; rej(new Error('YouTube player could not load')); };
    document.head.appendChild(s);
  });
  return api;
};

/** Length in seconds, read from a hidden, muted player; 0 if it can't be found within a few seconds. */
export async function ytDuration(id: string): Promise<number> {
  try {
    const YT = await loadApi();
    return await new Promise<number>((res) => {
      const host = document.createElement('div');
      host.style.cssText = 'position:fixed;left:-9999px;top:0;width:200px;height:120px;opacity:0;pointer-events:none';
      const box = document.createElement('div');
      host.appendChild(box);
      document.body.appendChild(host);
      let player: any, done = false;
      const finish = (secs: number) => {
        if (done) return;
        done = true;
        try { player?.destroy(); } catch {}
        host.remove();
        res(Math.round(secs) || 0);
      };
      setTimeout(() => finish(0), 10000);
      player = new YT.Player(box, {
        videoId: id,
        playerVars: { mute: 1, controls: 0 },
        events: {
          onReady: (e: any) => {
            const d = e.target.getDuration();
            if (d) return finish(d);
            // some videos only report their length once they start: play muted until they do
            e.target.mute();
            e.target.playVideo();
            const i = setInterval(() => { const x = e.target.getDuration?.(); if (x) { clearInterval(i); finish(x); } }, 300);
            setTimeout(() => clearInterval(i), 9500);
          },
          onError: () => finish(0),
        },
      });
    });
  } catch {
    return 0;
  }
}

// writing systems → the language they most likely mean, checked in this order
const SCRIPTS: [RegExp, string][] = [
  [/[ऀ-ॿ]/g, 'Hindi'], [/[ঀ-৿]/g, 'Bengali'], [/[਀-੿]/g, 'Punjabi'], [/[઀-૿]/g, 'Gujarati'],
  [/[଀-୿]/g, 'Odia'], [/[஀-௿]/g, 'Tamil'], [/[ఀ-౿]/g, 'Telugu'], [/[ಀ-೿]/g, 'Kannada'],
  [/[ഀ-ൿ]/g, 'Malayalam'], [/[؀-ۿ]/g, 'Urdu'], [/[가-힯ᄀ-ᇿ]/g, 'Korean'],
  [/[぀-ヿ]/g, 'Japanese'], [/[一-鿿]/g, 'Mandarin'], [/[Ѐ-ӿ]/g, 'Russian'],
];

/**
 * A best guess at a video's language from the script its title is written in (YouTube doesn't share the language
 * without an API key). Plain Latin letters count as English; a Hindi video with an English-letter title reads as English.
 */
export function guessLanguage(title: string): string {
  const t = String(title || '');
  let best = '', most = 0;
  for (const [re, lang] of SCRIPTS) {
    const n = (t.match(re) || []).length;
    if (n > most) { most = n; best = lang; }
  }
  if (best) return best;
  return /[A-Za-z]{3,}/.test(t) ? 'English' : '';
}

/**
 * Lecture / video pages of course sites need a login, so previews only see a sign-in page. Point those at the
 * public course page instead (Coursera /learn/<course>/…, older /lecture/<course>/…, Udemy /course/<course>/…).
 */
export function coursePage(url: string) {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, '');
    const parts = u.pathname.split('/').filter(Boolean);
    if (host.endsWith('coursera.org')) {
      if ((parts[0] === 'learn' || parts[0] === 'lecture') && parts[1]) return `https://www.coursera.org/learn/${parts[1]}`;
    }
    if (host.endsWith('udemy.com') && parts[0] === 'course' && parts[1]) return `https://www.udemy.com/course/${parts[1]}/`;
  } catch {}
  return url;
}

/** "welcome-to-machine-learning" → "Welcome to machine learning", for titles that are only a URL slug. */
const unslug = (t: string) => {
  const s = t.replace(/[-_]+/g, ' ').trim();
  return s ? s[0].toUpperCase() + s.slice(1) : '';
};
const looksLikeSlug = (t: string) => !/\s/.test(t) && /[-_]/.test(t);

/**
 * A course's total length in hours from its page text: Udemy's "22.5 total hours" / "12 hours on-demand video",
 * Coursera's "3 weeks at 10 hours a week" or "approx. 18 hours to complete". 0 when none is found.
 */
export function courseHours(text: string) {
  const t = String(text || '');
  const num = (re: RegExp) => { const m = t.match(re); return m ? +m[1] : 0; };
  const weeks = t.match(/(\d+)\s*weeks?\s*at\s*(\d+(?:\.\d+)?)\s*hours?\s*(?:a|per)\s*week/i);
  return (
    num(/(\d+(?:\.\d+)?)\s*total hours/i) ||
    num(/(\d+(?:\.\d+)?)\s*hours? on-demand video/i) ||
    (weeks ? +weeks[1] * +weeks[2] : 0) ||
    num(/approx(?:imately|\.)?\s*(\d+(?:\.\d+)?)\s*hours?\s*to complete/i) ||
    num(/(\d+(?:\.\d+)?)\s*hours?\s*(?:of (?:video|content)|long)\b/i)
  );
}

/**
 * Title, cover image, site name and language of any web page (e.g. a Udemy or Coursera course), via the free
 * microlink.io preview service — browsers can't read other sites' pages directly. Null if it can't be read.
 * Site logos (SVG / inline images) aren't used as covers, and slug-like titles are turned back into words.
 */
export async function linkPreview(url: string, withHours = false): Promise<{ title: string; image: string; site: string; lang: string; hours: number } | null> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 20000);
  try {
    // with withHours, the page's text comes back too (as data.text) so the course length can be read from it
    const rules = withHours ? '&data.text.selector=body&data.text.attr=text' : '';
    const r = await fetch(`https://api.microlink.io/?url=${encodeURIComponent(url)}${rules}`, { signal: ctl.signal });
    if (!r.ok) return null;
    const j = await r.json();
    const d = j && j.status === 'success' ? j.data : null;
    if (!d) return null;
    let lang = '';
    try { if (d.lang) lang = new Intl.DisplayNames(['en'], { type: 'language' }).of(String(d.lang).split('-')[0]) || ''; } catch {}
    const img = String(d.image?.url || '');
    const image = img && !img.startsWith('data:') && !/\.svg(\?|$)/i.test(img) && d.image?.type !== 'svg' ? img : '';
    let title = String(d.title || '');
    if (looksLikeSlug(title)) title = unslug(title);
    // "coursera.org" → "Coursera"
    const site = String(d.publisher || '').replace(/^www\./, '').replace(/\.(org|com|net|io|in|co)$/i, '').replace(/^./, (c) => c.toUpperCase());
    return { title, image, site, lang, hours: withHours ? courseHours(d.text) : 0 };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** 225 → "3:45" (a song's length). */
export const mmss = (secs: number) => `${Math.floor(secs / 60)}:${String(Math.round(secs % 60)).padStart(2, '0')}`;

export const isSpotifyTrack = (url: string) => /open\.spotify\.com\/(intl-[a-z]+\/)?track\//i.test(url);

/**
 * A Spotify track's song name, artist, album, length (seconds) and cover, read from its public page through the same
 * link preview service as courses (Spotify's own API needs a login).
 */
export async function spotifyTrack(url: string): Promise<{ title: string; artist: string; album: string; secs: number; image: string } | null> {
  try {
    const meta = (n: string, prop: string) => `&data.${n}.selector=${encodeURIComponent(`meta[name="${prop}"]`)}&data.${n}.attr=content`;
    const r = await fetch(`https://api.microlink.io/?url=${encodeURIComponent(url)}${meta('dur', 'music:duration')}${meta('musician', 'music:musician_description')}`);
    if (!r.ok) return null;
    const j = await r.json();
    const d = j && j.status === 'success' ? j.data : null;
    if (!d) return null;
    // description: "Ed Sheeran · ÷ (Deluxe) · Song · 2017"
    const parts = String(d.description || '').split(' · ');
    return {
      title: String(d.title || ''),
      artist: String(d.musician || d.author || parts[0] || ''),
      album: parts.length > 2 ? parts[1] : '',
      secs: +d.dur || 0,
      image: String(d.image?.url || ''),
    };
  } catch {
    return null;
  }
}
