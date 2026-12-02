/* ---------- Printing: a clean, ink-friendly page in a new window, then the browser's print dialog ---------- */

import { noteFontFamily, type NoteFont } from './noteFonts';

export type PrintSection = { heading?: string; head: string[]; rows: string[][]; empty?: string };

const esc = (v: string) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as Record<string, string>)[c]);

/** Opens a print-ready page of tables (a checkbox column first when `checks` is set) and starts printing. */
export function printTables(title: string, subtitle: string, sections: PrintSection[], checks = false) {
  const body = sections
    .map((s) => {
      const head = (checks ? ['<th class="ck"></th>'] : []).concat(s.head.map((h) => `<th>${esc(h)}</th>`)).join('');
      const rows = s.rows.length
        ? s.rows.map((r) => `<tr>${checks ? '<td class="ck"><span class="box"></span></td>' : ''}${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')
        : `<tr><td colspan="${s.head.length + (checks ? 1 : 0)}" class="mu">${esc(s.empty || 'Nothing here.')}</td></tr>`;
      return `${s.heading ? `<h2>${esc(s.heading)}</h2>` : ''}<table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>`;
    })
    .join('');
  printPage(title, subtitle, body);
}

/** Opens a print-ready page of rich text (e.g. one note; `html` must already be cleaned) and starts printing. */
export function printRich(title: string, subtitle: string, html: string, { pageSize, font }: { pageSize?: 'a4'; font?: NoteFont } = {}) {
  const family = noteFontFamily(font);
  const styles = `<style>${pageSize === 'a4' ? '@page{size:A4 portrait;margin:12mm}@media print{body{margin:0}}' : ''}
    ${family ? `h1,.rt{font-family:${family}}` : ''}</style>`;
  printPage(title, subtitle, `<div class="rt">${html}</div>`, styles);
}

function printPage(title: string, subtitle: string, body: string, styles = '', waitMs = 250) {
  const w = window.open('', '_blank', 'width=900,height=700');
  if (!w) { alert('Allow pop-ups for this site to print.'); return; }
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>
    *{box-sizing:border-box}body{font:14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;color:#111;margin:28px}
    h1{font-size:22px;margin:0 0 2px}.sub{color:#555;margin:0 0 18px;font-size:13px}h2{font-size:15px;margin:22px 0 8px}
    table{width:100%;border-collapse:collapse;margin-bottom:8px}th,td{border-bottom:1px solid #ccc;padding:7px 8px;text-align:left;vertical-align:top}
    th{font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:#444;border-bottom:2px solid #333}
    td.ck,th.ck{width:30px}.box{display:inline-block;width:14px;height:14px;border:1.5px solid #333;border-radius:3px}
    .rt img{max-width:100%}.rt mark{background:#eef4f0;border-left:3px solid #2d6a4f;border-radius:3px;padding:0 5px}.rt blockquote{border-left:3px solid #ccc;margin:8px 0;padding-left:12px;color:#444}.rt p{margin:0 0 8px}
    .mu{color:#777}footer{margin-top:24px;color:#888;font-size:11px}
    @media print{body{margin:12mm}tr{break-inside:avoid}}
  </style>${styles}</head><body><h1>${esc(title)}</h1><p class="sub">${esc(subtitle)}</p>${body}<footer>Printed from Life Manager · ${esc(new Date().toLocaleString('en-IN'))}</footer></body></html>`);
  w.document.close();
  w.focus();
  // let the page lay out before the dialog opens
  setTimeout(() => { w.print(); }, waitMs);
}

/**
 * A copy of what's on screen, ready for paper: controls gone (buttons, filters, tick boxes for selecting, hints), ticked rows
 * only when some are ticked, and table columns left empty by that removed. Masked values stay masked, as they're only what's shown.
 */
export function printableCopy(root: HTMLElement) {
  const c = root.cloneNode(true) as HTMLElement;
  // what's ticked stays ticked (a copy's markup doesn't carry it otherwise)
  const from = root.querySelectorAll('input'), to = c.querySelectorAll('input');
  from.forEach((x, i) => { if ((x as HTMLInputElement).checked) to[i].setAttribute('checked', ''); });
  const picked = c.querySelectorAll('.picked');
  if (picked.length) c.querySelectorAll('tbody tr, .ccard, .line').forEach((r) => { if (!r.classList.contains('picked')) r.remove(); });
  // a folded list of sub-activities prints in full: its every-item copy stands in for what's shown
  c.querySelectorAll('.chk-print').forEach((p) => { p.parentElement?.querySelectorAll(':scope > .chk-view:not(.chk-print)').forEach((x) => x.remove()); p.removeAttribute('hidden'); });
  // a tab bar is a div.sub; a sub-activity (li.sub) stays
  c.querySelectorAll('.lbar, .fbar, div.sub, .vtog, .msubs, .modal-bg, .hint, details, select, form, .selcol, .ract, .cact, .selck, .selbar, .nowrow, .unasg, .share-c, .voice-rec, audio, .voice-clip, [role="tablist"]').forEach((x) => x.remove());
  // a clickable tag still reads as a tag, a section heading as a heading, a card drawn as a button (`xkeep`) as the card; other buttons go
  c.querySelectorAll('button.xkeep').forEach((b) => { const d = document.createElement('div'); d.className = b.className; d.append(...b.childNodes); b.replaceWith(d); });
  c.querySelectorAll('button').forEach((b) => {
    if (b.classList.contains('chk-cyc')) { const s = document.createElement('span'); s.className = 'chk-mark'; s.textContent = b.classList.contains('on') ? '✓' : b.classList.contains('miss') ? '✕' : '☐'; b.replaceWith(s); }
    else if (b.classList.contains('tag') || b.classList.contains('done-h')) { const s = document.createElement('span'); s.className = b.className; s.textContent = b.textContent; b.replaceWith(s); } else b.remove();
  });
  c.querySelectorAll('table').forEach((t) => {
    const rows = [...t.querySelectorAll('tr')];
    const n = Math.max(0, ...rows.map((r) => r.children.length));
    for (let i = n - 1; i >= 0; i--) {
      const bodyRows = rows.filter((r) => r.parentElement?.tagName !== 'THEAD');
      const body = bodyRows.map((r) => r.children[i]).filter(Boolean);
      if (bodyRows.length && body.every((d) => !d.textContent?.replace(/[—\s]/g, '') && !d.querySelector('img, svg, input'))) rows.forEach((r) => r.children[i]?.remove());
    }
  });
  return c;
}

/** Prints a page as it's set up right now: its tab, view, filters and sort, in the app's own styles. */
export function printView(root: HTMLElement, title: string) {
  const tabs = [...root.querySelectorAll('.sub button.on, .sub [aria-selected="true"]')].map((b) => b.textContent?.trim()).filter(Boolean);
  const links = [...document.querySelectorAll('link[rel="stylesheet"]')].map((l) => `<link rel="stylesheet" href="${esc((l as HTMLLinkElement).href)}">`).join('');
  const css = `${links}<style>
    body{display:block;background:#fff;color:#111;margin:20px}.tw{overflow:visible!important;max-height:none!important}
    .card{box-shadow:none;break-inside:avoid}.cgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
    table{font-size:12px}th,td{position:static!important;background:none!important;white-space:normal!important}thead{display:table-header-group}
    @page{size:landscape;margin:10mm}@media print{body{margin:0}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}.line,.ccard,tr{break-inside:avoid}}
  </style>`;
  printPage(title, tabs.join(' › '), printableCopy(root).innerHTML, css, 800);
}
