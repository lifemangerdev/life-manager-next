/* ---------- A real .docx (OOXML) written with @zip.js/zip.js: clean HTML in, Word file out ---------- */

const esc = (v: string) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' } as Record<string, string>)[c]);
const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

type RunProps = { font?: string; b?: boolean; i?: boolean; u?: boolean; strike?: boolean; sz?: number; color?: string; shd?: string };
type ParaProps = { style?: string; numId?: number; ilvl?: number; jc?: string; indent?: number; border?: boolean; shade?: string };
type ListCtx = { numId?: number; ilvl: number };
type Rel = { id: string; target: string; type: string };

const TS_HALF_POINTS: Record<string, number> = { 'ts-xs': 16, 'ts-sm': 19, 'ts-lg': 28, 'ts-xl': 34, 'ts-xxl': 44 };
const HEADING_STYLE: Record<string, string> = { H1: 'Heading1', H2: 'Heading2', H3: 'Heading3', H4: 'Heading3' };
const cssVal = (style: string, prop: string) => (style.match(new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`, 'i')) || [])[1]?.trim() || '';
const alignOf = (el: HTMLElement) => {
  const v = (el.style?.textAlign || el.getAttribute('align') || '').toLowerCase();
  return v === 'center' || v === 'right' || v === 'justify' ? (v === 'justify' ? 'both' : v) : '';
};
/** CSS colors/names → six hex digits for OOXML; anything exotic falls back to black. */
const hexColor = (v: string) => {
  const s = String(v || '').trim();
  const short = s.match(/^#([0-9a-f]{3})$/i);
  if (short) return short[1].split('').map((c) => c + c).join('').toUpperCase();
  const full = s.match(/^#([0-9a-f]{6})$/i);
  if (full) return full[1].toUpperCase();
  const rgb = s.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgb) return rgb.slice(1, 4).map((n) => Math.min(255, +n).toString(16).padStart(2, '0')).join('').toUpperCase();
  return '000000';
};
const familyOf = (css: string) => {
  const m = css.match(/^\s*(?:"([^"]+)"|'([^']+)'|([^,;]+))/);
  return (m?.[1] || m?.[2] || m?.[3] || '').trim() || undefined;
};
/** CSS font-size → OOXML half-points (11pt body = 22). */
const sizeOf = (el: HTMLElement): number | undefined => {
  const v = el.style?.fontSize || '';
  if (/em$/.test(v)) return Math.round(22 * parseFloat(v));
  if (/pt$/.test(v)) return Math.round(parseFloat(v) * 2);
  if (/px$/.test(v)) return Math.round(parseFloat(v) * 1.5);
  return undefined;
};

function runXml(text: string, p: RunProps) {
  const rPr = [
    p.font ? `<w:rFonts w:ascii="${esc(p.font)}" w:hAnsi="${esc(p.font)}" w:cs="${esc(p.font)}"/>` : '',
    p.b ? '<w:b/>' : '', p.i ? '<w:i/>' : '', p.u ? '<w:u w:val="single"/>' : '', p.strike ? '<w:strike/>' : '',
    p.color ? `<w:color w:val="${hexColor(p.color)}"/>` : '',
    p.shd ? `<w:shd w:val="clear" w:color="auto" w:fill="${hexColor(p.shd)}"/>` : '',
    p.sz ? `<w:sz w:val="${p.sz}"/><w:szCs w:val="${p.sz}"/>` : '',
  ].join('');
  return `<w:r>${rPr ? `<w:rPr>${rPr}</w:rPr>` : ''}<w:t xml:space="preserve">${esc(text)}</w:t></w:r>`;
}

function paraXml(content: string, o: ParaProps = {}) {
  const pPr = [
    o.style ? `<w:pStyle w:val="${o.style}"/>` : '',
    o.numId ? `<w:numPr><w:ilvl w:val="${o.ilvl || 0}"/><w:numId w:val="${o.numId}"/></w:numPr>` : '',
    o.jc ? `<w:jc w:val="${o.jc}"/>` : '',
    o.indent ? `<w:ind w:left="${o.indent}"/>` : '',
    o.border ? '<w:pBdr><w:left w:val="single" w:sz="18" w:space="8" w:color="CCCCCC"/></w:pBdr>' : '',
    o.shade ? `<w:shd w:val="clear" w:color="auto" w:fill="${hexColor(o.shade)}"/>` : '',
    '<w:spacing w:after="100" w:line="276" w:lineRule="auto"/>',
  ].join('');
  return `<w:p><w:pPr>${pPr}</w:pPr>${content}</w:p>`;
}

/** Builds the <w:body> content from prepared HTML: paragraphs, headings, lists, quotes, links and tables. */
function bodyXml(root: Node, base: RunProps, rels: Rel[]) {
  let out = '', pending: string[] = [];
  const flush = (o: ParaProps = {}) => { if (pending.length) { out += paraXml(pending.join(''), o); pending = []; } };
  const paraProps = (el: HTMLElement, tag: string): ParaProps => ({
    style: HEADING_STYLE[tag] || (tag === 'BLOCKQUOTE' ? 'Quote' : undefined),
    jc: alignOf(el) || undefined,
    indent: tag === 'BLOCKQUOTE' ? 360 : undefined,
    border: tag === 'BLOCKQUOTE',
    shade: el.style?.backgroundColor ? hexColor(el.style.backgroundColor) : undefined,
  });
  const tableXml = (table: HTMLElement, props: RunProps) => {
    const rows = [...table.querySelectorAll('tr')];
    const cols = Math.max(1, ...rows.map((r) => r.children.length));
    const w = Math.floor(9000 / cols);
    const grid = `<w:tblGrid>${'<w:gridCol w:w="' + w + '"/>'.repeat(cols)}</w:tblGrid>`;
    const borders = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((s) => `<w:${s} w:val="single" w:sz="4" w:space="0" w:color="CCCCCC"/>`).join('');
    const body = rows.map((r) => `<w:tr>${[...r.children].map((c) => {
      const cell = c as HTMLElement, style = cell.getAttribute('style') || '';
      const bg = cssVal(style, 'background') || cssVal(style, 'background-color');
      const fg = cssVal(style, 'color');
      const cellProps: RunProps = { ...props, ...(/font-weight:\s*(bold|[6-9]00)/i.test(style) ? { b: true } : {}), ...(fg ? { color: fg } : {}) };
      const cellPr = `<w:tcW w:w="${w}" w:type="dxa"/>${bg ? `<w:shd w:val="clear" w:color="auto" w:fill="${hexColor(bg)}"/>` : ''}`;
      return `<w:tc><w:tcPr>${cellPr}</w:tcPr>${bodyXml(cell, cellProps, rels)}</w:tc>`;
    }).join('')}</w:tr>`).join('');
    return `<w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/><w:tblBorders>${borders}</w:tblBorders></w:tblPr>${grid}${body}</w:tbl>`;
  };
  const walk = (node: Node, props: RunProps, list: ListCtx) => {
    node.childNodes.forEach((child) => {
      if (child.nodeType === 3) {
        const text = (child.textContent || '').replace(/\s*\n\s*/g, ' ');
        if (text) pending.push(runXml(text, props));
        return;
      }
      if (child.nodeType !== 1) return;
      const el = child as HTMLElement, tag = el.tagName;
      const next: RunProps = { ...props };
      if (/^(B|STRONG)$/.test(tag)) next.b = true;
      if (/^(I|EM)$/.test(tag)) next.i = true;
      if (tag === 'U') next.u = true;
      if (/^(S|STRIKE)$/.test(tag)) next.strike = true;
      const ts = (el.className.match(/\bts-(xs|sm|lg|xl|xxl)\b/) || [])[0];
      if (ts) next.sz = TS_HALF_POINTS[ts];
      const sz = sizeOf(el);
      if (sz) next.sz = sz;
      if (el.style?.color) next.color = el.style.color;
      if (el.style?.fontFamily) next.font = familyOf(el.style.fontFamily) || next.font;
      if (/line-through/.test(el.style?.textDecoration || '')) next.strike = true;
      if (tag === 'MARK' || el.style?.backgroundColor || el.style?.background) next.shd = '#E3F1EA';
      if (tag === 'BR') { pending.push('<w:br/>'); return; }
      if (tag === 'A') {
        const href = el.getAttribute('href') || '';
        if (/^(https?:|mailto:)/i.test(href)) {
          const id = `rId${10 + rels.length}`;
          rels.push({ id, target: href, type: 'hyperlink' });
          const text = el.textContent || '';
          if (text) pending.push(`<w:hyperlink r:id="${id}">${runXml(text, { ...next, u: true, color: '#0563C1' })}</w:hyperlink>`);
          return;
        }
      }
      if (tag === 'TABLE') { flush(); out += tableXml(el, next); return; }
      if (tag === 'UL' || tag === 'OL') {
        flush();
        walk(el, next, { numId: el.hasAttribute('data-chk') ? undefined : tag === 'OL' ? 2 : 1, ilvl: list.ilvl });
        flush();
        return;
      }
      if (tag === 'LI') {
        flush();
        const o: ParaProps = {
          style: 'ListParagraph',
          numId: list.numId,
          ilvl: list.ilvl,
          indent: list.numId ? undefined : 360,
          jc: alignOf(el) || undefined,
        };
        walk(el, next, { numId: list.numId, ilvl: list.ilvl + 1 });
        flush(o);
        return;
      }
      if (/^(H1|H2|H3|H4|P|DIV|BLOCKQUOTE)$/.test(tag)) {
        const o = paraProps(el, tag);
        flush();
        walk(el, next, list);
        flush(o);
        return;
      }
      walk(el, next, list);
    });
  };
  walk(root, base, { numId: 1, ilvl: 0 });
  flush();
  return out;
}

const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
<Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>
<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`;

const ROOT_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`;

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="${W_NS}">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr></w:rPrDefault>
<w:pPrDefault><w:pPr><w:spacing w:after="100" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:after="80"/></w:pPr><w:rPr><w:b/><w:sz w:val="48"/><w:szCs w:val="48"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:after="260"/></w:pPr><w:rPr><w:color w:val="555555"/><w:sz w:val="20"/><w:szCs w:val="20"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="100"/></w:pPr><w:rPr><w:b/><w:sz w:val="34"/><w:szCs w:val="34"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="200" w:after="80"/></w:pPr><w:rPr><w:b/><w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="160" w:after="60"/></w:pPr><w:rPr><w:b/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/><w:basedOn w:val="Normal"/><w:qFormat/></w:style>
<w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:ind w:left="360"/><w:pBdr><w:left w:val="single" w:sz="18" w:space="8" w:color="CCCCCC"/></w:pBdr></w:pPr><w:rPr><w:color w:val="444444"/></w:rPr></w:style>
</w:styles>`;

const LEVELS = (fmt: string) => [0, 1, 2, 3, 4].map((i) =>
  `<w:lvl w:ilvl="${i}"><w:start w:val="1"/><w:numFmt w:val="${fmt}"/><w:lvlText w:val="${fmt === 'bullet' ? '•' : `%${i + 1}.`}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${720 + i * 360}" w:hanging="360"/></w:pPr></w:lvl>`).join('');

const NUMBERING = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:numbering xmlns:w="${W_NS}">
<w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/>${LEVELS('bullet')}</w:abstractNum>
<w:abstractNum w:abstractNumId="1"><w:multiLevelType w:val="hybridMultilevel"/>${LEVELS('decimal')}</w:abstractNum>
<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num>
<w:num w:numId="2"><w:abstractNumId w:val="1"/></w:num>
</w:numbering>`;

/** Packs the note into a standard .docx that Word, LibreOffice, Pages and Google Docs all open. */
export async function buildDocx(title: string, subtitle: string, html: string, font?: string): Promise<Blob> {
  const rels: Rel[] = [];
  const t = document.createElement('template');
  t.innerHTML = html || '';
  const family = familyOf(font || '')?.replace(/["']/g, '');
  const content = bodyXml(t.content, family ? { font: family } : {}, rels);
  const stamp = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="${W_NS}" xmlns:r="${R_NS}"><w:body>
${paraXml(runXml(title || 'Untitled', { b: true }), { style: 'Title' })}
${subtitle ? paraXml(runXml(subtitle, {}), { style: 'Subtitle' }) : ''}
${content}
<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr>
</w:body></w:document>`;
  const documentRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>
${rels.map((r) => `<Relationship Id="${r.id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${r.type}" Target="${esc(r.target)}" TargetMode="External"/>`).join('')}
</Relationships>`;
  const core = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<dc:title>${esc(title)}</dc:title><dc:creator>Life Manager</dc:creator><cp:lastModifiedBy>Life Manager</cp:lastModifiedBy>
<dcterms:created xsi:type="dcterms:W3CDTF">${stamp}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${stamp}</dcterms:modified>
</cp:coreProperties>`;
  const app = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Life Manager</Application></Properties>`;

  const zip = await import('@zip.js/zip.js');
  zip.configure({ useWebWorkers: false });
  const writer = new zip.ZipWriter(new zip.BlobWriter('application/vnd.openxmlformats-officedocument.wordprocessingml.document'));
  const files: [string, string][] = [
    ['[Content_Types].xml', CONTENT_TYPES], ['_rels/.rels', ROOT_RELS],
    ['word/document.xml', documentXml], ['word/_rels/document.xml.rels', documentRels],
    ['word/styles.xml', STYLES], ['word/numbering.xml', NUMBERING],
    ['docProps/core.xml', core], ['docProps/app.xml', app],
  ];
  for (const [name, text] of files) await writer.add(name, new zip.TextReader(text), { level: 6 });
  return await writer.close();
}
