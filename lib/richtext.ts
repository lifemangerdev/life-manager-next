/*
 * ✍️ Notes and descriptions stay plain text (so search, Ask Claude and exports read them), with simple formatting:
 * lines starting "- " (or "• ", "* ") are a bullet list, "1. " a numbered list, and **text** is bold.
 */
export type ListItem = { text: string; kids: ListNode[] };
export type ListNode = { t: 'ul' | 'ol'; start: number; items: ListItem[] };
export type Block = ListNode | { t: 'p'; text: string };

const BULLET = /^\s*[-•*]\s+/, NUM = /^\s*(\d+)[.)]\s+/;
/** How far a line is indented: 2 spaces (or a tab) a level. */
const levelOf = (line: string) => { const m = line.match(/^[ \t]*/)![0]; return Math.floor(m.replace(/\t/g, '  ').length / 2); };

/** The text as paragraphs and lists, in order; indented list lines are lists inside the item above them. */
export function blocksOf(text: string): Block[] {
  const out: Block[] = [];
  // the open lists, outermost first, each with the level it's at
  let stack: { node: ListNode; level: number }[] = [];
  for (const line of String(text ?? '').split('\n')) {
    const b = line.match(BULLET), n = line.match(NUM);
    if (!b && !n) { out.push({ t: 'p', text: line }); stack = []; continue; }
    const t: 'ul' | 'ol' = b ? 'ul' : 'ol', item = { text: line.replace(b ? BULLET : NUM, ''), kids: [] as ListNode[] };
    // a level deeper than the open list can be at most one more than it
    const level = stack.length ? Math.min(levelOf(line), stack[stack.length - 1].level + 1) : 0;
    while (stack.length && stack[stack.length - 1].level > level) stack.pop();
    const top = stack[stack.length - 1];
    if (top && top.level === level && top.node.t === t) { top.node.items.push(item); continue; }
    if (top && top.level === level) stack.pop(); // a different kind of list at the same level starts a new one
    const node: ListNode = { t, start: n ? +n[1] || 1 : 1, items: [item] };
    const parent = stack[stack.length - 1];
    if (parent && level > parent.level) parent.node.items[parent.node.items.length - 1].kids.push(node);
    else out.push(node);
    stack.push({ node, level });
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

/**
 * ⇥ / ⇤ the list lines from `start` to `end` one level in (dir 1) or out (-1); a numbered line counts on from the line
 * above it at its new level, or starts at 1. Lines that aren't in a list are left as they are.
 */
export function indentLines(text: string, start: number, end: number, dir: 1 | -1) {
  const lines = text.split('\n');
  let pos = 0, first = -1, last = -1;
  lines.forEach((l, i) => { const a = pos, b = pos + l.length; if (b >= start && a <= Math.max(start, end) && first < 0) first = i; if (a <= end) last = i; pos = b + 1; });
  if (first < 0) return { text, start, end, changed: false };
  let changed = false;
  for (let i = first; i <= last; i++) {
    const l = lines[i];
    const isB = BULLET.test(l), isN = NUM.test(l);
    if (!isB && !isN) continue;
    const lead = l.match(/^[ \t]*/)![0].replace(/\t/g, '  ');
    const nextLead = dir === 1 ? lead + '  ' : lead.slice(0, Math.max(0, lead.length - 2));
    if (nextLead === lead) continue;
    let body = l.replace(/^[ \t]*/, '');
    if (isN) {
      // the number it carries on from at its new level
      let n = 1;
      for (let j = i - 1; j >= 0; j--) {
        const pl = lines[j], plead = pl.match(/^[ \t]*/)![0].replace(/\t/g, '  ');
        if (!BULLET.test(pl) && !NUM.test(pl)) break;
        if (plead.length < nextLead.length) break;
        if (plead === nextLead) { const m = pl.match(NUM); n = m ? +m[1] + 1 : 1; break; }
      }
      body = body.replace(/^\d+/, String(n));
    }
    lines[i] = nextLead + body;
    changed = true;
  }
  const out = lines.join('\n');
  // the whole of the changed lines stays selected
  const from = lines.slice(0, first).reduce((a, l) => a + l.length + 1, 0), to = from + lines.slice(first, last + 1).join('\n').length;
  return { text: out, start: start === end ? Math.max(from, Math.min(to, start + (out.length - text.length))) : from, end: start === end ? Math.max(from, Math.min(to, start + (out.length - text.length))) : to, changed };
}

/** Whether the line the cursor is on is in a list. */
export const inList = (text: string, at: number) => { const a = text.lastIndexOf('\n', at - 1) + 1, b = text.indexOf('\n', at); const l = text.slice(a, b < 0 ? text.length : b); return BULLET.test(l) || NUM.test(l); };
