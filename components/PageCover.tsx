'use client';
import { useRef, useState } from 'react';
import { attDB, photoToAlbum, shrinkImage, useStore } from '@/lib/store';
import { NAV } from '@/lib/config';
import { AttImg, isUrl } from './Crud';

export const COVERS_KEY = 'covers'; // { [page key]: { id, name, type } | { id, url } | false (hidden) }

/** "fin:exp" → "Finance › Expenses" (just "Diet" for a one-page section). */
const pageName = (page: string) => {
  const [tk, sk] = page.split(':');
  const n = NAV.find((x) => x.k === tk), s = n?.subs.find((x) => x.k === sk);
  return n ? (n.subs.length > 1 && s ? `${n.t} › ${s.t}` : n.t) : page;
};
/** Your own cover photos are also kept in Photos › Productivity (each picture once). */
export const coverToAlbum = (page: string, cover: any, known?: any[]) =>
  cover ? photoToAlbum(cover, 'Productivity', `${pageName(page)} cover`, [pageName(page), 'Cover'], {}, known) : Promise.resolve(true);

/* ---------- Built-in covers: a gradient in the page's colours with its emoji, no downloads ---------- */

type Look = [string, string, string[]]; // [gradient from, gradient to, emoji — the first is the big one]
const SECTION_LOOKS: Record<string, Look> = {
  home: ['#2f7a5b', '#8fd3b0', ['🌿', '☀️', '🌱']],
  fin: ['#0f5132', '#5cc49a', ['💰', '💵', '📈']],
  health: ['#b4372b', '#f4a261', ['🏃', '💪', '🏋️']],
  diet: ['#3a7d2c', '#c5e17a', ['🥗', '🍎', '🥑']],
  work: ['#1f3a5f', '#5b8bd0', ['💼', '🖥️', '📊']],
  rel: ['#a23b72', '#f2a5c8', ['👥', '❤️', '🤝']],
  todo: ['#2a6f97', '#89c2d9', ['✅', '📝', '☑️']],
  habits: ['#6a4c93', '#c3a6e8', ['🔁', '🔥', '🎯']],
  cal: ['#c0392b', '#f5b7b1', ['📅', '🗓️', '⏰']],
  sched: ['#1b4965', '#62b6cb', ['🗓️', '⏰', '☕']],
  timer: ['#2d3142', '#7d8597', ['⏱️', '⌛', '⏳']],
  jr: ['#7f5539', '#ddb892', ['📓', '✍️', '🌙']],
  lists: ['#3d5a80', '#98c1d9', ['📋', '⭐', '📌']],
  notes: ['#b08900', '#ffe08a', ['📝', '💡', '📎']],
  photos: ['#6d597a', '#e0aaff', ['🖼️', '📸', '🌄']],
  docs: ['#495057', '#adb5bd', ['🗂️', '📄', '🪪']],
  feedback: ['#0077b6', '#90e0ef', ['💬', '💡', '🐞']],
  profile: ['#9c6644', '#e6ccb2', ['🙋', '😊', '🌟']],
  set: ['#343a40', '#868e96', ['⚙️', '🔧', '🎛️']],
};
const PAGE_LOOKS: Record<string, Look> = {
  'fin:exp': ['#9d0208', '#f48c06', ['💸', '🧾', '🛒']],
  'fin:inc': ['#2b9348', '#aacc00', ['💵', '🏦', '📈']],
  'fin:banks': ['#023e8a', '#48cae4', ['🏦', '💳', '🔐']],
  'fin:budget': ['#5a189a', '#c77dff', ['🎯', '📊', '🧮']],
  'fin:sav': ['#2d6a4f', '#95d5b2', ['🐖', '💰', '🎯']],
  'fin:cats': ['#3c6e71', '#a3cef1', ['🏷️', '🗂️', '🔖']],
  'fin:debt': ['#6a040f', '#e85d04', ['💳', '📉', '⛓️']],
  'fin:invest': ['#004b23', '#38b000', ['💹', '📈', '🪙']],
  'health:workout': ['#9d0208', '#ff7b00', ['🏋️', '💪', '🔥']],
  'health:physical': ['#0b525b', '#56cfe1', ['⚖️', '📏', '❤️']],
  'work:biz': ['#283618', '#dda15e', ['🏢', '🚀', '📈']],
  'timer:app': ['#22223b', '#9a8c98', ['📱', '⏱️', '📊']],
  'sched:ideal': ['#3a0ca3', '#7209b7', ['🌟', '🗓️', '🧘']],
  'lists:bk': ['#7f4f24', '#d4a373', ['📚', '📖', '🔖']],
  'lists:mv': ['#14213d', '#fca311', ['🎬', '🍿', '🎥']],
  'lists:mus': ['#3c096c', '#ff6d00', ['🎵', '🎧', '🎸']],
  'lists:word': ['#264653', '#2a9d8f', ['🔤', '📖', '✏️']],
  'lists:dcm': ['#283618', '#a7c957', ['📽️', '🌍', '🔎']],
  'lists:crs': ['#1d3557', '#457b9d', ['🎓', '📚', '💡']],
  'lists:video': ['#9b2226', '#ee9b00', ['▶️', '📺', '🎞️']],
  'lists:plc': ['#0077b6', '#ffb703', ['📍', '🏝️', '🏔️']],
  'lists:sw': ['#03045e', '#00b4d8', ['💻', '📱', '⌨️']],
  'lists:pw': ['#212529', '#6c757d', ['🔑', '🔐', '🛡️']],
  'lists:idea': ['#f77f00', '#fcbf49', ['💡', '✨', '🚀']],
  'lists:ven': ['#6f1d1b', '#bb9457', ['🏪', '🏷️', '🛍️']],
  'feedback:bug': ['#540b0e', '#e09f3e', ['🐞', '🛠️', '🔍']],
};
const lookFor = (page: string): Look => PAGE_LOOKS[page] || SECTION_LOOKS[page.split(':')[0]] || SECTION_LOOKS.home;

/** A faint tiled pattern of the page's emoji, as an SVG background. */
const patternOf = (emoji: string[]) => {
  const [a, b, c] = [emoji[1] || emoji[0], emoji[2] || emoji[0], emoji[0]];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="150" height="110"><g font-size="26" opacity="0.22">` +
    `<text x="10" y="40" transform="rotate(-12 22 32)">${a}</text><text x="85" y="35" transform="rotate(10 97 27)">${b}</text>` +
    `<text x="45" y="95" transform="rotate(6 57 87)">${c}</text><text x="118" y="98" transform="rotate(-8 130 90)">${a}</text></g></svg>`;
  return `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`;
};

function DefaultCover({ page }: { page: string }) {
  const [from, to, emoji] = lookFor(page);
  return (
    <div className="cover-def" style={{ backgroundImage: `${patternOf(emoji)}, linear-gradient(120deg, ${from}, ${to})` }} aria-hidden="true">
      <span className="cover-emoji">{emoji[0]}</span>
    </div>
  );
}

/**
 * A cover across the top of every page: a built-in one that suits the page, or your own photo. Hovering shows
 * Change / Link / Default / Hide; a hidden cover leaves small links to bring it back.
 */
export function PageCover({ page }: { page: string }) {
  const { S, setKey } = useStore();
  const file = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState('');
  const covers = S[COVERS_KEY] || {};
  const cur = covers[page];

  const set = (v: any) => {
    // a stored photo is replaced, so drop the old one
    if (cur && !cur.url) attDB.remove(cur.id).catch(() => {});
    setKey(COVERS_KEY, { ...covers, [page]: v });
  };
  const upload = async (f: File | undefined) => {
    if (!f) return;
    if (!f.type.startsWith('image/')) { setErr('Please choose a photo.'); return; }
    try {
      const { data } = await shrinkImage(f);
      // a new id each time, so the page shows the new photo straight away
      const meta = { id: `cover-${page}-${Date.now()}`, name: f.name, type: 'image/jpeg' };
      await attDB.put({ ...meta, data });
      set(meta);
      coverToAlbum(page, meta);
      setErr('');
    } catch {
      setErr('Could not read that photo, or browser storage is full.');
    }
    if (file.current) file.current.value = '';
  };
  const fromLink = () => {
    const u = window.prompt('Paste a link to a photo (https://…)');
    if (u === null) return;
    if (!isUrl(u.trim())) { setErr('The link must start with http:// or https://'); return; }
    const link = { id: `cover-${page}-${Date.now()}`, url: u.trim(), type: 'link' };
    set(link);
    coverToAlbum(page, link);
    setErr('');
  };
  // removing your own photo goes back to the built-in cover
  const remove = () => {
    if (cur && !cur.url) attDB.remove(cur.id).catch(() => {});
    const next = { ...covers };
    delete next[page];
    setKey(COVERS_KEY, next);
  };
  const hide = () => {
    if (cur && !cur.url) attDB.remove(cur.id).catch(() => {});
    setKey(COVERS_KEY, { ...covers, [page]: false });
  };

  const input = <input ref={file} type="file" accept="image/*" hidden onChange={(e) => upload(e.target.files?.[0])} />;
  // hidden: just the links to bring a cover back
  if (cur === false)
    return (
      <div className="cover-add">
        {input}
        <button type="button" className="lk" onClick={remove}>🎨 Show default cover</button>
        <button type="button" className="lk" onClick={() => file.current?.click()}>🖼️ Add cover photo</button>
        <button type="button" className="lk" onClick={fromLink}>🔗 Cover from link</button>
        {err ? <small style={{ color: 'var(--rd)' }}>{err}</small> : null}
      </div>
    );
  return (
    <div className="cover">
      {input}
      {cur ? <AttImg key={cur.id} att={cur} alt="" className="cover-img" /> : <DefaultCover page={page} />}
      <div className="cover-act">
        <button type="button" onClick={() => file.current?.click()}>🖼️ {cur ? 'Change cover' : 'Use my photo'}</button>
        <button type="button" onClick={fromLink}>🔗 Link</button>
        {cur ? <button type="button" onClick={remove} title="Go back to the built-in cover">↺ Default</button> : null}
        <button type="button" onClick={hide} title="No cover on this page">✕ Hide</button>
      </div>
      {err ? <small className="cover-err">{err}</small> : null}
    </div>
  );
}
