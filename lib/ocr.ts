/*
 * 📷 Text from a photo (e.g. a page of new words), read in the browser with Tesseract.js: loaded from its CDN the first
 * time it's needed, and the photo never leaves this device.
 */
const SRC = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
let loading: Promise<any> | null = null;
const load = () => {
  if ((window as any).Tesseract) return Promise.resolve((window as any).Tesseract);
  loading ||= new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = SRC; s.async = true;
    s.onload = () => ok((window as any).Tesseract);
    s.onerror = () => { loading = null; no(new Error('Couldn’t load the text reader. Check your connection and try again.')); };
    document.head.append(s);
  });
  return loading;
};

/** The text in an image (English), with `onProgress` 0–100 while it reads. */
export async function readImageText(file: File | Blob, onProgress?: (pct: number) => void): Promise<string> {
  const T = await load();
  const { data } = await T.recognize(file, 'eng', { logger: (m: any) => { if (m?.status === 'recognizing text' && onProgress) onProgress(Math.round((m.progress || 0) * 100)); } });
  return String(data?.text || '');
}

/** The lines of read text that look like words or phrases: trimmed, without bullets / numbers, no blanks or repeats. */
export const textLines = (text: string): string[] => [...new Set(text.split(/\r?\n/)
  .map((l) => l.replace(/^[\s\-–—•*·\d.)\]]+/, '').replace(/\s+/g, ' ').trim())
  .filter((l) => l.length > 1 && /\p{L}/u.test(l)))];
