/**
 * 🔊 An ✨ Ask answer as words to read out: the markdown's marks, links' addresses, code and table lines left out, and
 * long answers cut at a sentence (the full answer stays on screen).
 */
export function speakableAnswer(md: string, max = 900): string {
  let t = String(md || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^\s*\|?\s*:?-{2,}.*$/gm, ' ') // table rules
    .replace(/\|/g, ', ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/^\s{0,3}#{1,6}\s*/gm, '')
    .replace(/^\s*(?:[-*+•]|\d+[.)])\s+/gm, '')
    .replace(/[*_`~]+/g, '')
    .replace(/^-{3,}$/gm, ' ')
    .replace(/[ \t]*\n+[ \t]*/g, '. ')
    .replace(/(\.\s*){2,}/g, '. ')
    .replace(/\s*,\s*\./g, '.')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .replace(/^[.,\s]+/, '');
  if (t.length > max) { const cut = t.slice(0, max); const at = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('। ')); t = (at > max / 2 ? cut.slice(0, at + 1) : cut) + ' …'; }
  return t;
}
