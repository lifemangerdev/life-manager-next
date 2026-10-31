'use client';
import { useEffect, useState } from 'react';

// these already do something else when their photo is clicked: removing it, picking it from a list, or opening a playlist
const NOT = '.chk-pic, [role=listbox], [role=option], form img.logo, .albc-cov';

/** 🔍 Any saved photo, clicked anywhere in the app, opens large. Click or Esc closes it. */
export function PhotoZoom() {
  const [photo, setPhoto] = useState<{ src: string; alt: string } | null>(null);
  useEffect(() => {
    const click = (e: MouseEvent) => {
      const img = (e.target as HTMLElement).closest?.('img[data-zoom]') as HTMLImageElement | null;
      if (!img || img.closest(NOT) || !img.src) return;
      // before the row or button around it reacts
      e.preventDefault();
      e.stopPropagation();
      setPhoto({ src: img.src, alt: img.alt });
    };
    document.addEventListener('click', click, true);
    return () => document.removeEventListener('click', click, true);
  }, []);
  useEffect(() => {
    if (!photo) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setPhoto(null); } };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [photo]);
  if (!photo) return null;
  return (
    <div className="photo-zoom" role="dialog" aria-modal="true" aria-label="Photo" onClick={() => setPhoto(null)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photo.src} alt={photo.alt} referrerPolicy="no-referrer" />
      <button type="button" className="photo-zoom-x" aria-label="Close" autoFocus>✕</button>
    </div>
  );
}
