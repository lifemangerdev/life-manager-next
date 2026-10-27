/* ---------- Printing: a clean, ink-friendly page in a new window, then the browser's print dialog ---------- */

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
export function printRich(title: string, subtitle: string, html: string) {
  printPage(title, subtitle, `<div class="rt">${html}</div>`);
}

function printPage(title: string, subtitle: string, body: string) {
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
  </style></head><body><h1>${esc(title)}</h1><p class="sub">${esc(subtitle)}</p>${body}<footer>Printed from Life Manager · ${esc(new Date().toLocaleString('en-IN'))}</footer></body></html>`);
  w.document.close();
  w.focus();
  // let the page lay out before the dialog opens
  setTimeout(() => { w.print(); }, 250);
}
