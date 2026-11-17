/**
 * 🖼️ A photo that doesn't load (a dead link, a file that's gone, offline) shows the standard default picture instead of
 * a broken-image icon: everywhere (covers, contacts, cards, galleries), from one listener on the page.
 */
export const DEFAULT_PHOTO = '/default-photo.svg';

/** Swap a failed <img> to the default picture (once: if that fails too, it's left alone). */
export const showDefaultPhoto = (img: HTMLImageElement) => {
  if (img.dataset.fallback || img.src.endsWith(DEFAULT_PHOTO) || img.dataset.noFallback !== undefined) return false;
  img.dataset.fallback = '1';
  img.removeAttribute('srcset');
  img.src = DEFAULT_PHOTO;
  img.classList.add('photo-default');
  return true;
};

/** Listen for every image that fails on the page; returns the cleanup. */
export function watchBrokenPhotos(doc: Document = document) {
  const onError = (e: Event) => { const t = e.target; if (t instanceof HTMLImageElement) showDefaultPhoto(t); };
  doc.addEventListener('error', onError, true); // image errors don't bubble: caught on the way down
  return () => doc.removeEventListener('error', onError, true);
}
