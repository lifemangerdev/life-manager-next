const ALLOWED = ['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'H2', 'H3', 'UL', 'OL', 'LI', 'P', 'DIV', 'BR', 'BLOCKQUOTE', 'MARK'];
const TEXT_SIZES: Record<string, string> = { 1: 'ts-xs', 2: 'ts-sm', 4: 'ts-lg', 5: 'ts-xl', 6: 'ts-xxl', 7: 'ts-xxl' };
const BLOCKED = ['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG'];

/** Keep only the basic formatting tags, so pasted or imported HTML is safe to display. */
export function cleanHtml(h: string) {
  const t = document.createElement('template');
  t.innerHTML = h;
  const walk = (n: Node) => {
    [...n.childNodes].forEach((c) => {
      if (c.nodeType === 3) return;
      if (c.nodeType !== 1) { (c as ChildNode).remove(); return; }
      const el = c as HTMLElement;
      if (BLOCKED.includes(el.tagName)) { el.remove(); return; }
      walk(el);
      // an @mention keeps only what names and finds it
      if (el.tagName === 'A' && /^\w+:[\w.-]+$/.test(el.dataset.m || '') && /^\w+\/\w+$/.test(el.dataset.go || '')) {
        const { m, go, n } = el.dataset;
        [...el.attributes].forEach((a) => el.removeAttribute(a.name));
        el.className = 'mention'; el.dataset.m = m; el.dataset.go = go; if (n) el.dataset.n = n.slice(0, 200);
        el.setAttribute('href', '#');
      } else if (el.tagName === 'FONT' || (el.tagName === 'SPAN' && /\bts-/.test(el.className))) {
        // 🔠 text size: the toolbar's <font size> (or a kept size) as a size class; normal size unwraps
        const cls = el.tagName === 'FONT' ? TEXT_SIZES[String(el.getAttribute('size') || '')] : (el.className.match(/\bts-[a-z]+\b/) || [''])[0];
        if (!cls) { el.replaceWith(...el.childNodes); return; }
        const span = el.ownerDocument.createElement('span'); span.className = cls; span.append(...el.childNodes); el.replaceWith(span);
      } else if (ALLOWED.includes(el.tagName)) {
        // ↔ a block's alignment stays (from the toolbar's text-align, or an old align="")
        const align = /^(P|DIV|H2|H3|LI|BLOCKQUOTE)$/.test(el.tagName) ? ((el.style?.textAlign || el.getAttribute('align') || '').toLowerCase()) : '';
        const dueTasks = el.tagName === 'DIV' && el.getAttribute('data-jr-due') === '1';
        // ☑ a checklist (a list marked data-chk) and its ticked items (data-done) keep their marks
        const chk = el.tagName === 'UL' && el.hasAttribute('data-chk'), done = el.tagName === 'LI' && el.hasAttribute('data-done');
        [...el.attributes].forEach((a) => el.removeAttribute(a.name));
        if (dueTasks) el.setAttribute('data-jr-due', '1');
        if (chk) el.setAttribute('data-chk', '1');
        if (done) el.setAttribute('data-done', '1');
        if (['center', 'right', 'justify'].includes(align)) el.setAttribute('style', `text-align:${align}`);
      }
      else el.replaceWith(...el.childNodes);
    });
  };
  walk(t.content);
  return t.innerHTML;
}
