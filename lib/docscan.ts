/*
 * Reads an ID document's number from an uploaded photo or PDF, entirely in the browser: the file never leaves the
 * device. A PDF's own text is used when it has some (e-Aadhaar, e-PAN, DigiLocker downloads); photos and scanned
 * PDFs are read with OCR (tesseract.js, whose language data is downloaded from a CDN the first time).
 */

export type ScanKind = 'adh' | 'pan' | 'vid' | 'psp' | 'dlc';

export const SCAN_LABEL: Record<ScanKind, string> = {
  adh: 'Aadhaar number', pan: 'PAN', vid: 'Voter ID number', psp: 'Passport number', dlc: 'Licence number',
};

/* ---------- Finding the number in text ---------- */

// Verhoeff check digit, which every Aadhaar number ends with
const VD = [[0,1,2,3,4,5,6,7,8,9],[1,2,3,4,0,6,7,8,9,5],[2,3,4,0,1,7,8,9,5,6],[3,4,0,1,2,8,9,5,6,7],[4,0,1,2,3,9,5,6,7,8],[5,9,8,7,6,0,4,3,2,1],[6,5,9,8,7,1,0,4,3,2],[7,6,5,9,8,2,1,0,4,3],[8,7,6,5,9,3,2,1,0,4],[9,8,7,6,5,4,3,2,1,0]];
const VP = [[0,1,2,3,4,5,6,7,8,9],[1,5,7,6,2,8,3,0,9,4],[5,8,0,3,7,9,6,1,4,2],[8,9,1,6,0,4,3,5,2,7],[9,4,5,3,1,2,6,8,7,0],[4,2,8,6,5,7,3,9,0,1],[2,7,9,3,8,0,6,4,1,5],[7,0,4,6,9,1,3,2,5,8]];
export const verhoeffOk = (n: string) => [...n].reverse().reduce((c, d, i) => VD[c][VP[i % 8][+d]], 0) === 0;

// OCR mixes up look-alike characters: fix them by position (a letter slot gets a letter, a digit slot a digit)
const TO_LETTER: Record<string, string> = { '0': 'O', '1': 'I', '2': 'Z', '5': 'S', '6': 'G', '8': 'B' };
const TO_DIGIT: Record<string, string> = { O: '0', D: '0', Q: '0', I: '1', L: '1', Z: '2', S: '5', G: '6', B: '8', T: '7' };
const shape = (s: string, mask: string) => [...s].map((c, i) => (mask[i] === 'A' ? TO_LETTER[c] || c : TO_DIGIT[c] || c)).join('');
/** Tokens of `len` letters / digits that fit `mask` (A = letter, 9 = digit) once look-alikes are fixed. */
const byMask = (text: string, mask: string) => {
  const re = new RegExp(`^${mask.replace(/A/g, '[A-Z]').replace(/9/g, '[0-9]')}$`);
  // whole tokens only, not a piece of a longer word or number
  return (text.toUpperCase().match(new RegExp(`(?<![A-Z0-9])[A-Z0-9]{${mask.length}}(?![A-Z0-9])`, 'g')) || [])
    .map((t) => shape(t, mask)).filter((t) => re.test(t));
};
const first = (xs: string[]) => xs[0] || '';

/** The document's number in this text, or ''. */
export function findNumber(kind: ScanKind, text: string): string {
  const t = text.replace(/[|]/g, ' ');
  if (kind === 'adh') {
    // 12 digits, usually as 4 4 4; a 16-digit Virtual ID (4 4 4 4) is skipped, and the check digit must match
    const runs = t.replace(/[OoDQ]/g, '0').replace(/[Il]/g, '1').match(/\d(?:[  ]?\d)*/g) || [];
    for (const r of runs) {
      const d = r.replace(/\D/g, '');
      if (d.length === 12 && /^[2-9]/.test(d) && verhoeffOk(d)) return d;
    }
    return '';
  }
  // a word-boundary-free read of the text, so "PAN:ABCDE1234F" or line breaks inside don't matter
  const flat = t.toUpperCase().replace(/[^A-Z0-9\s]/g, ' ');
  if (kind === 'pan') return first(byMask(flat, 'AAAAA9999A').filter((x) => 'PCHFATBLJG'.includes(x[3]))) || first(byMask(flat, 'AAAAA9999A'));
  if (kind === 'vid') return first(byMask(flat, 'AAA9999999'));
  if (kind === 'psp') {
    // the machine-readable line starts with the number: "P<IND…" then "A1234567<…"
    const mrz = t.toUpperCase().replace(/\s/g, '').match(/([A-Z][0-9]{7})<?\d[A-Z]{3}\d{6}/);
    return mrz ? mrz[1] : first(byMask(flat, 'A9999999'));
  }
  if (kind === 'dlc') {
    // state code, RTO, year of issue, 7 digits: "MH12 20110012345", "MH-1220110012345"
    const m = flat.replace(/\s+/g, ' ').match(/\b([A-Z]{2})\s?-?\s?(\d{2})\s?-?\s?((?:19|20)\d{2})\s?(\d{7})\b/);
    return m ? m.slice(1).join('') : '';
  }
  return '';
}

/* ---------- Reading the file ---------- */

const PDFJS_VER = '4.10.38'; // keep in step with package.json

export async function pdfjs() {
  const lib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  lib.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_VER}/legacy/build/pdf.worker.min.mjs`;
  return lib;
}

async function ocr(images: (Blob | HTMLCanvasElement)[], onStep?: (s: string) => void) {
  onStep?.('Reading the photo… (the first time this downloads the text reader)');
  const { createWorker } = await import('tesseract.js');
  const w = await createWorker('eng');
  try {
    let text = '';
    for (const im of images) text += '\n' + (await w.recognize(im)).data.text;
    return text;
  } finally {
    await w.terminate();
  }
}

/** The PDF's text, or its first pages as images when it has none (a scan). Asks for the password of a locked PDF. */
async function readPdf(file: File, askPassword: (wrong: boolean) => string | null) {
  const lib = await pdfjs();
  const data = new Uint8Array(await file.arrayBuffer());
  let password: string | undefined, wrong = false;
  for (;;) {
    try {
      const doc = await lib.getDocument({ data: data.slice(), password }).promise;
      const pages = Math.min(doc.numPages, 3);
      let text = '';
      for (let i = 1; i <= pages; i++) {
        const c = await (await doc.getPage(i)).getTextContent();
        text += '\n' + c.items.map((x: any) => x.str || '').join(' ');
      }
      if (text.replace(/\s/g, '').length > 20) return { text };
      const images: HTMLCanvasElement[] = [];
      for (let i = 1; i <= pages; i++) {
        const page = await doc.getPage(i);
        const vp = page.getViewport({ scale: 2 });
        const canvas = document.createElement('canvas');
        canvas.width = vp.width; canvas.height = vp.height;
        await page.render({ canvasContext: canvas.getContext('2d')!, viewport: vp }).promise;
        images.push(canvas);
      }
      return { images };
    } catch (e: any) {
      if (e?.name !== 'PasswordException') throw e;
      const p = askPassword(wrong);
      if (p === null) return null; // cancelled
      password = p; wrong = true;
    }
  }
}

/**
 * The number on an uploaded document: { no } when found, { no: '' } when the file was read but no number matched,
 * null when reading was cancelled (a locked PDF's password prompt).
 */
export async function scanDocument(kind: ScanKind, file: File, onStep?: (s: string) => void): Promise<{ no: string } | null> {
  if (file.type === 'application/pdf') {
    onStep?.('Reading the PDF…');
    const r = await readPdf(file, (wrong) => window.prompt(
      (wrong ? 'That password didn’t open it. ' : 'This PDF is password-protected. ')
      + (kind === 'adh' ? 'For an e-Aadhaar it’s the first 4 letters of your name in CAPITALS and your birth year, e.g. ASHA1990.' : 'Type its password to read the number from it.'),
    ));
    if (!r) return null;
    const text = r.text ?? (await ocr(r.images!, onStep));
    return { no: findNumber(kind, text) };
  }
  if (!file.type.startsWith('image/')) return { no: '' };
  return { no: findNumber(kind, await ocr([file], onStep)) };
}
