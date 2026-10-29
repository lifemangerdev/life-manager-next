'use client';
import { PointerEvent as RPointerEvent, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

type Box = { x: number; y: number; w: number; h: number }; // fractions of the shown image, 0–1
type Grip = 'move' | 'nw' | 'ne' | 'sw' | 'se';
const ASPECTS: [string, number][] = [['Free', 0], ['1:1', 1], ['4:3', 4 / 3], ['3:4', 3 / 4], ['16:9', 16 / 9]];
const MIN = 0.05;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const loadImg = (src: string) => new Promise<HTMLImageElement>((ok, bad) => {
  const im = new Image();
  // links: asked for with CORS so the crop can be read back (a site that doesn't allow it fails here, not on save)
  if (!src.startsWith('blob:') && !src.startsWith('data:')) im.crossOrigin = 'anonymous';
  im.onload = () => ok(im);
  im.onerror = () => bad(new Error('Could not load the photo'));
  im.src = src;
});

/** A centred box of the given aspect (in image pixels), as large as fits; Free keeps 90% of the photo. */
const fit = (a: number, nw: number, nh: number): Box => {
  if (!a) return { x: 0.05, y: 0.05, w: 0.9, h: 0.9 };
  let w = 0.9, h = (w * nw) / (nh * a);
  if (h > 0.9) { h = 0.9; w = (h * nh * a) / nw; }
  return { x: (1 - w) / 2, y: (1 - h) / 2, w, h };
};

/**
 * ✂️ Crop a photo before it's saved: drag the box or its corners, pick a shape, rotate.
 * `src` is a blob/data URL or a photo link; `onDone` gets the cropped file (PNG kept as PNG, else JPEG).
 */
export function Cropper({ src, name, aspect: start = 0, onDone, onClose }: { src: string; name: string; aspect?: number; onDone: (file: File) => void; onClose: () => void }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [err, setErr] = useState('');
  const [aspect, setAspect] = useState(start); // e.g. 1:1 for a profile photo (`Field.crop`), still changeable
  const [box, setBox] = useState<Box>({ x: 0.05, y: 0.05, w: 0.9, h: 0.9 });
  const wrap = useRef<HTMLDivElement>(null);
  const drag = useRef<{ g: Grip; px: number; py: number; b: Box } | null>(null);
  const png = /\.png$/i.test(name) || src.startsWith('data:image/png');

  useEffect(() => {
    let on = true;
    loadImg(src).then((im) => { if (!on) return; setImg(im); setBox(fit(start, im.naturalWidth, im.naturalHeight)); }).catch(() => on && setErr('Couldn’t open this photo for cropping (a photo link may not allow it — download the photo and pick the file instead).'));
    return () => { on = false; };
  }, [src]);
  // Escape closes the cropper only, not the form behind it
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', k, true);
    return () => window.removeEventListener('keydown', k, true);
  }, [onClose]);

  const nw = img?.naturalWidth || 1, nh = img?.naturalHeight || 1;
  const pickAspect = (a: number) => { setAspect(a); setBox(fit(a, nw, nh)); };

  const rotate = () => {
    if (!img) return;
    const c = document.createElement('canvas');
    c.width = nh; c.height = nw;
    const g = c.getContext('2d')!;
    g.translate(nh, 0); g.rotate(Math.PI / 2); g.drawImage(img, 0, 0);
    loadImg(c.toDataURL(png ? 'image/png' : 'image/jpeg', 0.95)).then((im) => { setImg(im); setBox(fit(aspect, im.naturalWidth, im.naturalHeight)); }).catch(() => {});
  };

  const down = (g: Grip) => (e: RPointerEvent) => {
    e.preventDefault(); e.stopPropagation();
    (e.target as Element).setPointerCapture(e.pointerId);
    drag.current = { g, px: e.clientX, py: e.clientY, b: box };
  };
  const move = (e: RPointerEvent) => {
    const d = drag.current, el = wrap.current;
    if (!d || !el) return;
    const r = el.getBoundingClientRect();
    const dx = (e.clientX - d.px) / r.width, dy = (e.clientY - d.py) / r.height, b = d.b;
    if (d.g === 'move') return setBox({ ...b, x: clamp(b.x + dx, 0, 1 - b.w), y: clamp(b.y + dy, 0, 1 - b.h) });
    // the opposite corner stays put
    const west = d.g === 'nw' || d.g === 'sw', north = d.g === 'nw' || d.g === 'ne';
    const ax = west ? b.x + b.w : b.x, ay = north ? b.y + b.h : b.y;
    let w = clamp(west ? b.w - dx : b.w + dx, MIN, west ? ax : 1 - ax);
    let h = clamp(north ? b.h - dy : b.h + dy, MIN, north ? ay : 1 - ay);
    if (aspect) {
      const roomH = north ? ay : 1 - ay;
      h = (w * nw) / (nh * aspect);
      if (h > roomH) { h = roomH; w = (h * nh * aspect) / nw; }
      if (h < MIN) { h = MIN; w = (h * nh * aspect) / nw; }
    }
    setBox({ x: west ? ax - w : ax, y: north ? ay - h : ay, w, h });
  };
  const up = () => { drag.current = null; };

  const save = () => {
    if (!img) return;
    const sx = Math.round(box.x * nw), sy = Math.round(box.y * nh), sw = Math.max(1, Math.round(box.w * nw)), sh = Math.max(1, Math.round(box.h * nh));
    const c = document.createElement('canvas');
    c.width = sw; c.height = sh;
    c.getContext('2d')!.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    const type = png ? 'image/png' : 'image/jpeg';
    try {
      c.toBlob((b) => {
        if (!b) return setErr('Couldn’t crop this photo.');
        const base = name.replace(/\.[^.]+$/, '') || 'photo';
        onDone(new File([b], `${base}-cropped.${png ? 'png' : 'jpg'}`, { type }));
      }, type, 0.92);
    } catch {
      setErr('Couldn’t crop this photo (a photo link may not allow it — download the photo and pick the file instead).');
    }
  };

  const pct = (v: number) => `${v * 100}%`;
  return createPortal(
    // clicks and keys stay in here, so the form behind doesn't close or react
    <div className="modal-bg top" onClick={(e) => { e.stopPropagation(); onClose(); }} onChange={(e) => e.stopPropagation()}>
      <div className="modal wide crop-modal" role="dialog" aria-modal="true" aria-labelledby="crop-t" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <h3 id="crop-t" style={{ margin: 0 }}>⬚ Crop photo</h3>
          <button type="button" className="x" aria-label="Close" onClick={onClose}>✕</button>
        </div>
        {err ? <p style={{ color: 'var(--rd)' }}>{err}</p> : !img ? <p className="mu">Opening the photo…</p> : (
          <>
            <div className="crop-tools">
              {ASPECTS.map(([l, a]) => (
                <button key={l} type="button" className={'fclear' + (aspect === a ? ' on' : '')} aria-pressed={aspect === a} onClick={() => pickAspect(a)}>{l}</button>
              ))}
              <span style={{ flex: 1 }} />
              <button type="button" className="fclear" onClick={rotate} title="Rotate 90° clockwise">↻ Rotate</button>
            </div>
            <div className="crop-stage">
              <div ref={wrap} className="crop-wrap" onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
                <img src={img.src} alt="Photo to crop" draggable={false} />
                <div className="crop-box" style={{ left: pct(box.x), top: pct(box.y), width: pct(box.w), height: pct(box.h) }} onPointerDown={down('move')}>
                  {(['nw', 'ne', 'sw', 'se'] as Grip[]).map((g) => <span key={g} className={'crop-h ' + g} onPointerDown={down(g)} />)}
                </div>
              </div>
            </div>
            <p className="mu" style={{ fontSize: 12, margin: '6px 0 0' }}>Drag the box to move it, its corners to resize. {Math.round(box.w * nw)} × {Math.round(box.h * nh)} px</p>
          </>
        )}
        <div className="modal-act">
          <button type="button" className="btn" style={{ background: 'var(--sf)', color: 'var(--tx)', border: '1px solid var(--bd)' }} onClick={onClose}>Cancel</button>
          <button type="button" className="btn" disabled={!img || !!err} onClick={save}>✓ Use cropped photo</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
