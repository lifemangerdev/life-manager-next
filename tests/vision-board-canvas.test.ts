// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: any[] = [{ id: 1, owner: 'me', title: 'Original card', notes: '' }];
const put = vi.fn(async () => {});
const get = vi.fn(async () => ({ data: 'data:image/jpeg;base64,AA==' }));
const add = vi.fn((_key, card) => { rows.push(card); });
const patch = vi.fn((_key, id, changes) => { Object.assign(rows.find((row) => row.id === id), changes); });

vi.mock('@/lib/store', async (original) => ({
  ...(await original<any>()),
  useStore: () => ({ list: () => rows, add, patch, del() {} }),
  shrinkImage: async () => ({ data: 'data:image/jpeg;base64,AA==' }),
  attDB: { put, get },
}));

function transferEvent(type: 'paste' | 'drop', file: File) {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: 310, clientY: 200 });
  Object.defineProperty(event, type === 'drop' ? 'dataTransfer' : 'clipboardData', { value: { files: [file], types: ['Files'] } });
  return event;
}

it('pastes and drops photos, and saves free positions and sizes for canvas cards', async () => {
  const { VisionBoard } = await import('@/components/pages/VisionBoard');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const render = () => root.render(createElement(VisionBoard, { owner: 'me' }));
  try {
    await act(async () => render());
    const canvas = host.querySelector<HTMLDivElement>('.vision-board-canvas')!;
    const photo = new File(['example'], 'mountains.png', { type: 'image/png' });
    await act(async () => canvas.dispatchEvent(transferEvent('paste', photo)));
    expect(put).toHaveBeenCalledWith(expect.objectContaining({ type: 'image/jpeg' }));
    expect(add).toHaveBeenCalledWith('visionBoard', expect.objectContaining({ title: 'mountains', owner: 'me' }));
    await act(async () => canvas.dispatchEvent(transferEvent('drop', new File(['example'], 'coast.png', { type: 'image/png' }))));
    expect(add).toHaveBeenLastCalledWith('visionBoard', expect.objectContaining({
      title: 'coast', placement: { x: 310, y: 200, width: 220 },
    }));

    const move = host.querySelector<HTMLButtonElement>('[aria-label="Move Original card"]')!;
    move.setPointerCapture = vi.fn();
    const pointer = (type: string, x: number, y: number) => {
      const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y });
      Object.defineProperty(event, 'pointerId', { value: 1 });
      move.dispatchEvent(event);
    };
    await act(async () => {
      pointer('pointerdown', 20, 20);
      pointer('pointermove', 120, 80);
      pointer('pointerup', 120, 80);
      render();
    });
    expect(patch).toHaveBeenCalledWith('visionBoard', 1, { placement: { x: 116, y: 76, width: 220 } });
    const resize = host.querySelector<HTMLButtonElement>('[aria-label="Resize Original card"]')!;
    await act(async () => {
      resize.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      render();
    });
    expect(move.closest('article')?.style.width).toBe('230px');
    expect(move.closest('article')?.style.left).toBe('116px');
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});

it('pastes a photo into the card being edited', async () => {
  const { VisionBoard } = await import('@/components/pages/VisionBoard');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const original = rows.find((row) => row.id === 1)!;
  delete original.photo;
  patch.mockClear();
  put.mockClear();
  try {
    await act(async () => root.render(createElement(VisionBoard, { owner: 'me' })));
    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Edit Original card"]')!.click());
    const form = host.querySelector<HTMLFormElement>('form')!;
    const photo = new File(['example'], 'card-photo.png', { type: 'image/png' });
    await act(async () => form.dispatchEvent(transferEvent('paste', photo)));
    expect(form.textContent).toContain('Pasted image ready to save');
    await act(async () => {
      form.requestSubmit();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(put).toHaveBeenCalledWith(expect.objectContaining({ type: 'image/jpeg' }));
    expect(patch).toHaveBeenCalledWith('visionBoard', 1, expect.objectContaining({
      photo: expect.objectContaining({ type: 'image/jpeg', name: 'card-photo.png' }),
    }));
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});

it('exports both formats with the full canvas and photos while omitting its edit controls', async () => {
  const { VisionBoard } = await import('@/components/pages/VisionBoard');
  const exporter = await import('@/lib/export');
  const download = vi.spyOn(exporter, 'downloadCanvasBoard').mockResolvedValue();
  const card = {
    id: 91, owner: 'me', title: 'Note beyond the viewport', notes: 'Still exported',
    photo: { id: 'offscreen-photo' }, placement: { x: 1040, y: 620, width: 220 },
  };
  rows.push(card);
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  try {
    await act(async () => root.render(createElement(VisionBoard, { owner: 'me' })));
    for (const [label, format] of [['Download photo', 'png'], ['Download PDF', 'pdf']]) {
      get.mockClear();
      const button = [...host.querySelectorAll('button')].find((item) => item.textContent === label)!;
      await act(async () => button.click());
      expect(get).toHaveBeenCalledWith('offscreen-photo');
      const [copy, title, actualFormat] = download.mock.lastCall!;
      expect(title).toBe('Vision Board');
      expect(actualFormat).toBe(format);
      expect(copy.querySelector('button')).toBeNull();
      const exported = [...copy.querySelectorAll('article')].find((item) => item.textContent?.includes(card.title))!;
      expect(exported.style.left).toBe('1040px');
      expect(exported.style.top).toBe('620px');
      expect(exported.querySelector('img')?.getAttribute('src')).toBe('data:image/jpeg;base64,AA==');
    }
  } finally {
    await act(async () => root.unmount());
    host.remove();
    rows.splice(rows.indexOf(card), 1);
    download.mockRestore();
  }
});

it('pans the board with the hand tool without moving cards', async () => {
  const { VisionBoard } = await import('@/components/pages/VisionBoard');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  patch.mockClear();
  try {
    await act(async () => root.render(createElement(VisionBoard, { owner: 'me' })));
    const hand = host.querySelector<HTMLButtonElement>('.vision-board-hand')!;
    const viewport = host.querySelector<HTMLDivElement>('.vision-board-viewport')!;
    const canvas = host.querySelector<HTMLDivElement>('.vision-board-canvas')!;
    canvas.setPointerCapture = vi.fn();
    const pointer = (type: string, x: number, y: number) => {
      const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y });
      Object.defineProperty(event, 'pointerId', { value: 1 });
      canvas.dispatchEvent(event);
    };

    await act(async () => hand.click());
    expect(hand.getAttribute('aria-pressed')).toBe('true');
    await act(async () => {
      pointer('pointerdown', 220, 180);
      pointer('pointermove', 150, 120);
      pointer('pointerup', 150, 120);
    });
    expect(viewport.scrollLeft).toBe(70);
    expect(viewport.scrollTop).toBe(60);
    expect(patch).not.toHaveBeenCalled();

    await act(async () => canvas.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })));
    expect(viewport.scrollLeft).toBe(110);
    await act(async () => canvas.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    expect(hand.getAttribute('aria-pressed')).toBe('false');
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});

it('keeps the same canvas when entering and leaving full page', async () => {
  const { VisionBoard } = await import('@/components/pages/VisionBoard');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  try {
    await act(async () => root.render(createElement(VisionBoard, { owner: 'me' })));
    const canvas = host.querySelector('.vision-board-canvas')!;
    const toggle = Array.from(host.querySelectorAll('button')).find(b => b.textContent?.includes('Full page'))!;
    await act(async () => toggle.click());
    expect(host.querySelector('.vision-board-full .vision-board-canvas')).toBe(canvas);
    expect(toggle.textContent).toContain('Exit full page');
    await act(async () => toggle.click());
    expect(host.querySelector('.vision-board-full')).toBeNull();
    await act(async () => toggle.click());
    await act(async () => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
    expect(host.querySelector('.vision-board-full')).toBeNull();
    expect(host.querySelector('.vision-board-canvas')).toBe(canvas);
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});
