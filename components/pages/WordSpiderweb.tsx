'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { nameKey } from '@/lib/categories';
import { Empty } from '../ui';

const WIDTH = 920, HEIGHT = 520, SUBJECT_LIMIT = 10, WORD_LIMIT = 44;
const MIN_ZOOM = 0.75, MAX_ZOOM = 3;
const clampZoom = (zoom: number) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom));
type Point = { x: number; y: number };
type Camera = Point & { zoom: number };

const touchPair = (points: Point[]) => {
  const [a, b] = points;
  return { center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, distance: Math.hypot(a.x - b.x, a.y - b.y) };
};

const COLORS = ['#71d5c2', '#edbd79', '#aaa7f2', '#92beef', '#e5a5c5', '#a4d284'];

type Word = { id: number | string; word: string; subj?: string | string[]; meaning?: string };
type Subject = { name: string; words: Word[] };
type Node = { id: string; label: string; x: number; y: number; color: string; subject?: string; word?: Word };

function layout(subjects: [string, Subject][], words: Word[]) {
  const hubs = subjects.map(([key, subject], i): Node => ({
    id: 'subject:' + key, subject: key, label: subject.name, color: COLORS[i % COLORS.length],
    x: WIDTH / 2 + (subjects.length > 1 ? Math.cos(i * 2 * Math.PI / subjects.length - Math.PI / 2) * 225 : 0),
    y: HEIGHT / 2 + (subjects.length > 1 ? Math.sin(i * 2 * Math.PI / subjects.length - Math.PI / 2) * 126 : 0),
  }));
  const bySubject = new Map(hubs.map((hub) => [hub.subject!, hub]));
  const links: [Node, Node][] = [];
  const nodes = words.flatMap((word, i): Node[] => {
    const names = Array.isArray(word.subj) ? word.subj : word.subj ? [word.subj] : [];
    const subjects = [...new Set(names.map(nameKey))];
    const owners = subjects.map((key) => bySubject.get(key)).filter((node): node is Node => !!node);
    if (!owners.length) return [];
    const angle = i * 2.3999632297;
    const node = {
      id: 'word:' + word.id, word, label: word.word, color: owners[0].color,
      x: owners.reduce((sum, owner) => sum + owner.x, 0) / owners.length + Math.cos(angle) * (51 + i % 3 * 18),
      y: owners.reduce((sum, owner) => sum + owner.y, 0) / owners.length + Math.sin(angle) * (51 + i % 3 * 18),
    };
    owners.forEach((owner) => links.push([owner, node]));
    return [node];
  });
  const all = [...hubs, ...nodes];
  for (let step = 0; step < 72; step++) {
    for (const [hub, word] of links) {
      const dx = hub.x - word.x, dy = hub.y - word.y, distance = Math.hypot(dx, dy) || 1;
      const pull = (distance - 110) * 0.035;
      word.x += dx / distance * pull;
      word.y += dy / distance * pull;
    }
    for (const word of nodes) {
      for (const other of all) {
        if (word === other) continue;
        const dx = word.x - other.x, dy = word.y - other.y, distance = Math.hypot(dx, dy) || 1;
        const push = Math.max(0, (other.subject ? 78 : 68) - distance) * 0.14;
        word.x += dx / distance * push;
        word.y += dy / distance * push;
      }
      word.x = Math.max(36, Math.min(WIDTH - 36, word.x));
      word.y = Math.max(36, Math.min(HEIGHT - 36, word.y));
    }
  }
  return { nodes: all, links };
}

export function WordSpiderweb({ rows, subjectRows, onOpen }: { rows: Word[]; subjectRows: { name: string }[]; onOpen: (row: Word) => void }) {
  const subjects = useMemo(() => {
    const index = new Map<string, Subject>();
    const labels = new Map(subjectRows.map((subject) => [nameKey(subject.name), subject.name]));
    for (const word of rows) {
      const names = Array.isArray(word.subj) ? word.subj : word.subj ? [word.subj] : [];
      const seen = new Set<string>();
      for (const name of names) {
        const key = nameKey(name);
        if (!key || seen.has(key)) continue;
        seen.add(key);
        const subject = index.get(key);
        if (subject) subject.words.push(word);
        else index.set(key, { name: labels.get(key) || String(name).trim(), words: [word] });
      }
    }
    return index;
  }, [rows, subjectRows]);
  const [focus, setFocus] = useState('');
  const [page, setPage] = useState(0);
  const [hover, setHover] = useState('');
  const [camera, setCamera] = useState({ x: 0, y: 0, zoom: 1 });
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; startX: number; startY: number } | null>(null);
  const touches = useRef(new Map<number, Point>());
  const pinch = useRef<{ camera: Camera; center: Point; distance: number } | null>(null);
  const pinched = useRef(false);
  const selected = subjects.get(focus);
  const orderedSubjects = useMemo(() => [...subjects].sort((a, b) => a[1].name.localeCompare(b[1].name)), [subjects]);
  const featured = useMemo(() => [...subjects].sort((a, b) => b[1].words.length - a[1].words.length).slice(0, SUBJECT_LIMIT), [subjects]);
  const graph = useMemo(() => {
    if (selected) {
      const words = selected.words.slice(page * WORD_LIMIT, (page + 1) * WORD_LIMIT);
      const other = new Map<string, number>();
      for (const word of words) {
        const names = Array.isArray(word.subj) ? word.subj : word.subj ? [word.subj] : [];
        for (const key of new Set(names.map(nameKey))) {
          if (key !== focus && subjects.has(key)) other.set(key, (other.get(key) || 0) + 1);
        }
      }
      const hubs: [string, Subject][] = [[focus, selected], ...[...other].sort((a, b) => b[1] - a[1]).slice(0, SUBJECT_LIMIT - 1).map(([key]): [string, Subject] => [key, subjects.get(key)!])];
      return layout(hubs, words);
    }
    const words = new Map<Word['id'], Word>();
    // Sample evenly across the featured subjects, without making a word-to-word link for every pair.
    for (let i = 0; i < WORD_LIMIT && words.size < WORD_LIMIT; i++) {
      for (const [, subject] of featured) {
        const word = subject.words[i];
        if (word && words.size < WORD_LIMIT) words.set(word.id, word);
      }
    }
    return layout(featured, [...words.values()]);
  }, [featured, focus, page, selected, subjects]);

  useEffect(() => {
    const context = canvas.current?.getContext('2d');
    if (!context) return;
    const ratio = canvas.current!.width / WIDTH;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, WIDTH, HEIGHT);
    for (const [hub, word] of graph.links) {
      const active = hover === hub.id || hover === word.id;
      context.globalAlpha = hover ? (active ? 0.9 : 0.14) : 0.45;
      context.strokeStyle = hub.color;
      context.lineWidth = active ? 1.8 : 1;
      context.beginPath();
      context.moveTo(hub.x, hub.y);
      context.lineTo(word.x, word.y);
      context.stroke();
    }
    context.globalAlpha = 1;
  }, [graph, hover]);
  useEffect(() => { setPage(0); }, [selected?.words.length]);

  const reset = () => setCamera({ x: 0, y: 0, zoom: 1 });
  const choose = (key: string) => { setFocus(key); setPage(0); setHover(''); reset(); };
  const zoom = (delta: number) => setCamera((value) => ({ ...value, zoom: clampZoom(value.zoom + delta) }));
  const endPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    if (touches.current.delete(event.pointerId)) pinch.current = null;
    if (drag.current?.id === event.pointerId) drag.current = null;
  };
  if (!subjects.size) return <Empty>Add a subject to a word to start the spiderweb.</Empty>;

  return (
    <section className="card word-web" aria-label="Word spiderweb">
      <div className="word-web-controls">
        <label>Subject <select value={selected ? focus : ''} onChange={(event) => choose(event.target.value)}>
          <option value="">Overview</option>
          {orderedSubjects.map(([key, subject]) => <option key={key} value={key}>{subject.name} ({subject.words.length})</option>)}
        </select></label>
        <div className="word-web-zoom" role="group" aria-label="Graph zoom">
          <button type="button" className="fclear" disabled={camera.zoom <= MIN_ZOOM} onClick={() => zoom(-0.25)}>− Zoom out</button>
          <button type="button" className="fclear" onClick={reset}>Reset view</button>
          <button type="button" className="fclear" disabled={camera.zoom >= MAX_ZOOM} onClick={() => zoom(0.25)}>＋ Zoom in</button>
        </div>
      </div>
      <div className="word-web-frame"
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          if (!touches.current.size) pinched.current = false;
          if (event.pointerType === 'touch') {
            if (touches.current.size >= 2) return;
            touches.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
            if (touches.current.size === 2) {
              const pair = touchPair([...touches.current.values()]);
              pinch.current = { ...pair, camera };
              pinched.current = true;
              drag.current = null;
              for (const id of touches.current.keys()) event.currentTarget.setPointerCapture?.(id);
              return;
            }
          }
          if ((event.target as HTMLElement).closest('button')) return;
          drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, startX: camera.x, startY: camera.y };
          event.currentTarget.setPointerCapture?.(event.pointerId);
        }}
        onPointerMove={(event) => {
          const tracked = touches.current.has(event.pointerId);
          if (!tracked && drag.current?.id !== event.pointerId) return;
          const point = { x: event.clientX, y: event.clientY };
          if (tracked) touches.current.set(event.pointerId, point);
          const box = event.currentTarget.getBoundingClientRect();
          if (!box.width || !box.height) return;
          const gesture = pinch.current;
          if (gesture && touches.current.size === 2) {
            const { center, distance } = touchPair([...touches.current.values()]);
            if (!gesture.distance) {
              if (distance) pinch.current = { camera, center, distance };
              return;
            }
            const zoom = clampZoom(gesture.camera.zoom * distance / gesture.distance);
            const factor = zoom / gesture.camera.zoom;
            const x = (gesture.center.x - box.left) / box.width * 100 - 50;
            const y = (gesture.center.y - box.top) / box.height * 100 - 50;
            // Keep the point under the midpoint stable while the fingers spread or move.
            setCamera({
              zoom,
              x: gesture.camera.x + (center.x - gesture.center.x) / box.width * 100 + (1 - factor) * (x - gesture.camera.x),
              y: gesture.camera.y + (center.y - gesture.center.y) / box.height * 100 + (1 - factor) * (y - gesture.camera.y),
            });
            return;
          }
          const start = drag.current;
          if (!start || start.id !== event.pointerId) return;
          setCamera((value) => ({ ...value, x: start.startX + (point.x - start.x) / box.width * 100, y: start.startY + (point.y - start.y) / box.height * 100 }));
        }}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        onClickCapture={(event) => {
          if (!pinched.current || !event.detail) return;
          event.preventDefault();
          event.stopPropagation();
        }}
      >
        <div className="word-web-plane" style={{ transform: `translate(${camera.x}%, ${camera.y}%) scale(${camera.zoom})` }}>
          <canvas ref={canvas} width={WIDTH * 2} height={HEIGHT * 2} aria-hidden="true" />
          {graph.nodes.map((node) => (
            <button type="button" key={node.id} aria-label={node.word ? `Open word: ${node.label}` : `Focus subject: ${node.label}`}
              className={'word-web-node ' + (node.word ? 'word-web-word' : 'word-web-subject')}
              data-label-side={node.word ? (node.x > WIDTH / 2 ? 'left' : 'right') : undefined} title={node.label}
              style={{ left: node.x / WIDTH * 100 + '%', top: node.y / HEIGHT * 100 + '%', color: node.color }}
              onPointerEnter={() => setHover(node.id)} onPointerLeave={() => setHover('')}
              onFocus={() => setHover(node.id)} onBlur={() => setHover('')}
              onClick={() => node.word ? onOpen(node.word) : choose(node.subject!)}>
              <span className="word-web-dot" /><span className="word-web-label">{node.label}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="word-web-footer">
        <span className="mu">{selected ? `Showing ${page * WORD_LIMIT + 1}–${Math.min((page + 1) * WORD_LIMIT, selected.words.length)} of ${selected.words.length} words` : 'Select a subject to see its words. Select a word to open it.'}</span>
        {selected && selected.words.length > WORD_LIMIT ? <div role="group" aria-label="Word pages">
          <button type="button" className="fclear" disabled={!page} onClick={() => { setPage((value) => value - 1); reset(); }}>Previous</button>
          <button type="button" className="fclear" disabled={(page + 1) * WORD_LIMIT >= selected.words.length} onClick={() => { setPage((value) => value + 1); reset(); }}>Next</button>
        </div> : null}
      </div>
      <details className="word-web-visible">
        <summary>Words in view</summary>
        <div className="minis">{graph.nodes.flatMap((node) => node.word
          ? [<button key={node.id} type="button" className="fclear" onClick={() => onOpen(node.word!)}>{node.label}</button>]
          : [])}</div>
      </details>
    </section>
  );
}
