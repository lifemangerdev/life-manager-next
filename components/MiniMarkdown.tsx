'use client';
import { Fragment, ReactNode } from 'react';

/**
 * 📝 Markdown from ✨ Ask (Claude / Gemini) shown as it's meant to look: headings, **bold**, *italics*, `code`, links,
 * bullet and numbered lists (nested by indent), --- dividers and | tables |. Built as elements, never as raw HTML, so
 * nothing in an answer can run.
 */
export function MiniMarkdown({ text }: { text: string }) {
  return <div className="md">{blocks(String(text || '').replace(/\r\n?/g, '\n'))}</div>;
}

type Item = { indent: number; ordered: boolean; text: string };

function blocks(src: string): ReactNode[] {
  const lines = src.split('\n');
  const out: ReactNode[] = [];
  let para: string[] = [];
  let items: Item[] = [];
  const flushPara = () => { if (para.length) { out.push(<p key={out.length}>{para.map((l, i) => <Fragment key={i}>{i ? <br /> : null}{inline(l)}</Fragment>)}</p>); para = []; } };
  const flushList = () => { if (items.length) { out.push(<Fragment key={out.length}>{list(items, 0, 0).node}</Fragment>); items = []; } };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const t = line.trim();
    if (!t) { flushPara(); flushList(); continue; }
    const h = /^(#{1,6})\s+(.*)$/.exec(t);
    if (h) { flushPara(); flushList(); const lvl = Math.min(6, h[1].length + 2); const H = `h${lvl}` as 'h3'; out.push(<H key={out.length} className="md-h">{inline(h[2].replace(/\s*#+\s*$/, ''))}</H>); continue; }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(t.replace(/\s+/g, ''))) { flushPara(); flushList(); out.push(<hr key={out.length} />); continue; }
    // a table: | a | b | then |---|---|
    if (t.startsWith('|') && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(lines[i + 1])) {
      flushPara(); flushList();
      const cells = (l: string) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const head = cells(t); const rows: string[][] = [];
      i += 2;
      while (i < lines.length && lines[i].trim().startsWith('|')) { rows.push(cells(lines[i])); i++; }
      i--;
      out.push(<div key={out.length} className="md-tw"><table><thead><tr>{head.map((c, j) => <th key={j}>{inline(c)}</th>)}</tr></thead><tbody>{rows.map((r, ri) => <tr key={ri}>{r.map((c, j) => <td key={j}>{inline(c)}</td>)}</tr>)}</tbody></table></div>);
      continue;
    }
    const li = /^(\s*)([-*+•]|\d+[.)])\s+(.*)$/.exec(line);
    if (li) { flushPara(); items.push({ indent: li[1].replace(/\t/g, '  ').length, ordered: /\d/.test(li[2]), text: li[3] }); continue; }
    // a line under a list item, indented: part of that item
    if (items.length && /^\s{2,}/.test(line)) { items[items.length - 1].text += ' ' + t; continue; }
    flushList();
    para.push(t);
  }
  flushPara(); flushList();
  return out;
}

/** Items from `start` at this indent (deeper ones nest under the item before them). */
function list(items: Item[], start: number, indent: number): { node: ReactNode; next: number } {
  const lis: ReactNode[] = [];
  const ordered = items[start].ordered;
  let i = start;
  while (i < items.length && items[i].indent >= indent) {
    const it = items[i];
    if (it.indent > indent && lis.length) {
      const sub = list(items, i, it.indent);
      lis[lis.length - 1] = <li key={lis.length - 1}>{(lis[lis.length - 1] as any).props.children}{sub.node}</li>;
      i = sub.next;
      continue;
    }
    lis.push(<li key={lis.length}>{inline(it.text)}</li>);
    i++;
  }
  return { node: ordered ? <ol>{lis}</ol> : <ul>{lis}</ul>, next: i };
}

/** **bold**, *italic* / _italic_, `code`, [text](https://…) and bare https:// links. */
function inline(s: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*([^*]+)\*\*|__([^_]+)__|`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\*([^*\s][^*]*)\*|_([^_\s][^_]*)_|(https?:\/\/[^\s)]+))/g;
  let last = 0, m: RegExpExecArray | null, k = 0;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index));
    if (m[2] || m[3]) out.push(<strong key={k++}>{inline(m[2] || m[3])}</strong>);
    else if (m[4]) out.push(<code key={k++}>{m[4]}</code>);
    else if (m[5]) out.push(<a key={k++} href={m[6]} target="_blank" rel="noopener noreferrer">{m[5]}</a>);
    else if (m[7] || m[8]) out.push(<em key={k++}>{inline(m[7] || m[8])}</em>);
    else if (m[9]) out.push(<a key={k++} href={m[9]} target="_blank" rel="noopener noreferrer">{m[9]}</a>);
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}
