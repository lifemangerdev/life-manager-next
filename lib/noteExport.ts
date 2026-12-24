/* ---------- Downloading one note from its full-page view: PDF, Word .doc, Word .docx ---------- */

import { htmlToPdf, save, titledFile } from './export';
import { noteFontFamily, type NoteFont } from './noteFonts';
import { buildDocx } from './docx';

export type NoteExport = {
  title: string;
  subtitle?: string;
  html: string;          // already cleaned note HTML, or a <table> for a sheet note
  font?: NoteFont;
  a4?: boolean;
};

const esc = (v: string) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' } as Record<string, string>)[c]);
const TS_SIZE: Record<string, string> = { 'ts-xs': '.75em', 'ts-sm': '.875em', 'ts-lg': '1.25em', 'ts-xl': '1.5em', 'ts-xxl': '2em' };

/** Tidies the note's HTML for Word: checklists become ☐/☑ text, sizes and highlights become inline styles, app markup goes. */
export function prepareNoteHtml(html: string) {
  const t = document.createElement('template');
  t.innerHTML = html || '';
  const walk = (node: Node) => {
    [...node.childNodes].forEach((c) => {
      if (c.nodeType !== 1) return;
      const el = c as HTMLElement;
      walk(el);
      // an @mention is an in-app link; Word should just show the person's name
      if (el.tagName === 'A' && el.classList.contains('mention')) { el.replaceWith(...el.childNodes); return; }
      const size = (el.className.match(/\bts-(xs|sm|lg|xl|xxl)\b/) || [])[0];
      if (size && el.tagName === 'SPAN') el.style.fontSize = TS_SIZE[size.slice(3)];
      if (el.tagName === 'MARK') el.style.backgroundColor = '#e3f1ea';
      if (el.tagName === 'LI' && el.parentElement?.hasAttribute('data-chk')) {
        const done = el.hasAttribute('data-done');
        el.insertBefore(document.createTextNode(done ? '☑ ' : '☐ '), el.firstChild);
        if (done) el.style.textDecoration = 'line-through';
      }
      if (el.tagName === 'BLOCKQUOTE') { el.style.borderLeft = '3px solid #ccc'; el.style.paddingLeft = '12px'; el.style.color = '#444'; }
      [...el.attributes].forEach((a) => {
        if (a.name !== 'href' && a.name !== 'style' && a.name !== 'data-chk' && a.name !== 'data-done') el.removeAttribute(a.name);
      });
    });
  };
  walk(t.content);
  return t.innerHTML;
}

/** Clean, ink-friendly note page: title, subtitle, rich body in the note's own font, and a footer. */
function notePageHtml(data: NoteExport, body: string) {
  const family = (noteFontFamily(data.font) || 'Arial, sans-serif').replace(/"/g, "'");
  return `<div style="box-sizing:border-box;background:#fff;color:#111;font:16px/1.65 ${family};padding:40px 45px">
    <h1 style="margin:0 0 4px;font-size:28px;line-height:1.25;color:#111">${esc(data.title || 'Untitled')}</h1>
    ${data.subtitle ? `<p style="margin:0 0 22px;font-size:13px;color:#555">${esc(data.subtitle)}</p>` : '<div style="height:18px"></div>'}
    <div class="rt" style="font-family:${family}">${body}</div>
    <p style="margin-top:28px;padding-top:8px;border-top:1px solid #e5e5e5;font:12px/1.4 Arial, sans-serif;color:#888">Downloaded from Life Manager · ${esc(new Date().toLocaleString('en-IN'))}</p>
  </div>`;
}

const wordDocument = (title: string, html: string) => `<!doctype html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><meta http-equiv="Content-Type" content="text/html; charset=utf-8">
<title>${esc(title)}</title>
<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom><w:DoNotOptimizeForBrowser/></w:WordDocument></xml><![endif]-->
<style>
@page WordSection1{size:21cm 29.7cm;margin:2cm 2cm 2cm 2cm}
div.WordSection1{page:WordSection1}
h1,h2,h3{color:#111}h1{font-size:24pt;margin:0 0 4pt}h2{font-size:15pt;margin:14pt 0 6pt;border-bottom:1px solid #ddd;padding-bottom:3pt}h3{font-size:12.5pt;margin:10pt 0 4pt}
p,div,li{line-height:1.5;margin:0 0 6pt}ul,ol{margin:4pt 0 8pt;padding-left:24pt}blockquote{margin:8pt 0;padding-left:12pt;border-left:3px solid #ccc;color:#444}
table{border-collapse:collapse;width:100%}td{border:1px solid #ccc;padding:5pt;vertical-align:top}.sub{color:#555;font-size:10pt;margin:0 0 18pt}.foot{color:#888;font-size:9pt;margin-top:20pt;border-top:1px solid #e5e5e5;padding-top:6pt}
</style></head>
<body><div class="WordSection1">${html}</div></body></html>`;

/** 📕 A portrait A4 PDF of the note, drawn from its cleaned HTML (with its font and checklists). */
export async function downloadNotePdf(data: NoteExport) {
  await htmlToPdf(notePageHtml(data, `<div class="rt">${data.html}</div>`), data.title || 'Untitled', 794);
}

/** 📄 A Word .doc (classic Word HTML) that Word, LibreOffice and Google Docs open. */
export function downloadNoteDoc(data: NoteExport) {
  const title = data.title || 'Untitled';
  const family = noteFontFamily(data.font);
  const body = `<h1>${esc(title)}</h1>${data.subtitle ? `<p class="sub">${esc(data.subtitle)}</p>` : ''}<div style="${family ? `font-family:${family.replace(/"/g, "'")};` : ''}">${prepareNoteHtml(data.html)}</div><p class="foot">Downloaded from Life Manager · ${esc(new Date().toLocaleString('en-IN'))}</p>`;
  save(new Blob(['﻿', wordDocument(title, body)], { type: 'application/msword' }), titledFile(title, 'doc'));
}

/** 📘 A real Word .docx (OOXML in a zip) with headings, lists, checklists, formatting and tables. */
export async function downloadNoteDocx(data: NoteExport) {
  const title = data.title || 'Untitled';
  const blob = await buildDocx(title, data.subtitle || '', prepareNoteHtml(data.html), noteFontFamily(data.font));
  save(blob, titledFile(title, 'docx'));
}
