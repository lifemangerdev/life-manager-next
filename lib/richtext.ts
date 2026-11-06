/*
 * ✍️ Notes and descriptions stay plain text (so search, Ask Claude and exports read them), with simple formatting:
 * lines starting "- " (or "• ", "* ") are a bullet list, "1. " a numbered list, and **text** is bold.
 */
export type Block = { t: 'ul' | 'ol'; items: string[]; start: number } | { t: 'p'; text: string };

const BULLET = /^\s*[-•*]\s+/, NUM = /^\s*(\d+)[.)]\s+/;

/** The text as paragraphs and lists, in order. */
export function blocksOf(text: string): Block[] {
  const out: Block[] = [];
  for (const line of String(text ?? '').split('\n')) {
    const b = line.match(BULLET), n = line.match(NUM), last = out[out.length - 1];
    if (b) { const item = line.replace(BULLET, ''); if (last?.t === 'ul') last.items.push(item); else out.push({ t: 'ul', items: [item], start: 1 }); }
    else if (n) { const item = line.replace(NUM, ''); if (last?.t === 'ol') last.items.push(item); else out.push({ t: 'ol', items: [item], start: +n[1] || 1 }); }
    else out.push({ t: 'p', text: line });
  }
  return out;
}

/** Whether the text uses any formatting (lists or bold). */
export const isFormatted = (text: any) => /^\s*([-•*]|\d+[.)])\s+/m.test(String(text ?? '')) || /\*\*[^*\n]+\*\*/.test(String(text ?? ''));

/** "a **b** c" → [["a ", false], ["b", true], [" c", false]] */
export const boldParts = (s: string): [string, boolean][] => String(s).split(/(\*\*[^*\n]+\*\*)/).filter(Boolean).map((x) => (/^\*\*[^*\n]+\*\*$/.test(x) ? [x.slice(2, -2), true] : [x, false]));

/** The marker the next line of a list starts with, when this line is in one ("- ", "3. "); '' otherwise. */
export function nextMarker(line: string): string {
  const b = line.match(/^(\s*[-•*]\s+)/);
  if (b) return b[1];
  const n = line.match(/^(\s*)(\d+)([.)]\s+)/);
  return n ? `${n[1]}${+n[2] + 1}${n[3]}` : '';
}

/** Turns the lines from `start` to `end` into a bullet / numbered list, or back to plain lines if they already are one. */
export function toggleList(text: string, start: number, end: number, kind: 'ul' | 'ol') {
  const from = text.lastIndexOf('\n', start - 1) + 1;
  const toNl = text.indexOf('\n', end), to = toNl < 0 ? text.length : toNl;
  const lines = text.slice(from, to).split('\n');
  const re = kind === 'ul' ? BULLET : NUM;
  const all = lines.every((l) => re.test(l) || !l.trim());
  const next = lines.map((l, i) => (all ? l.replace(re, '') : `${kind === 'ul' ? '- ' : `${i + 1}. `}${l.replace(BULLET, '').replace(NUM, '')}`));
  const joined = next.join('\n');
  return { text: text.slice(0, from) + joined + text.slice(to), start: from, end: from + joined.length };
}
