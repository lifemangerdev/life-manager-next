/** A box to read or rearrange HTML in, in a document that isn't live: nothing in it runs or loads, unlike a normal element's innerHTML. */
export const inertBox = () => document.implementation.createHTMLDocument('').createElement('div');

/* Web addresses typed into any text become links when shown. Only what's shown changes: what's saved stays as typed. */
const URLS = /(https?:\/\/[^\s<]+|www\.[^\s<]+\.[^\s<]+)/gi;

export type TextPart = { text: string; href?: string };
/** Text split into plain parts and links; a full stop or bracket after an address stays out of it. */
export function splitLinks(text: string): TextPart[] {
  const out: TextPart[] = [];
  let at = 0;
  for (const m of text.matchAll(URLS)) {
    let url = m[0];
    while (/[.,;:!?'"”’)\]]$/.test(url) && !(url.endsWith(')') && url.includes('('))) url = url.slice(0, -1);
    if (m.index > at) out.push({ text: text.slice(at, m.index) });
    out.push({ text: url, href: /^http/i.test(url) ? url : `https://${url}` });
    at = m.index + url.length;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}

/** The same for rich text about to be shown: addresses in its words become links. */
export function linkHtml(html: string) {
  const t = document.createElement('template');
  t.innerHTML = html;
  const walk = (n: Node) => [...n.childNodes].forEach((c) => {
    if (c.nodeType === 1) { if ((c as HTMLElement).tagName !== 'A') walk(c); return; }
    if (c.nodeType !== 3) return;
    const parts = splitLinks(c.textContent || '');
    if (!parts.some((p) => p.href)) return;
    (c as ChildNode).replaceWith(...parts.map((p) => {
      if (!p.href) return document.createTextNode(p.text);
      const a = document.createElement('a');
      a.href = p.href; a.textContent = p.text; a.target = '_blank'; a.rel = 'noopener noreferrer';
      return a;
    }));
  });
  walk(t.content);
  return t.innerHTML;
}
