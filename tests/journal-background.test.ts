// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { Journal } from '@/components/pages/planner';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const imageData = 'data:image/png;base64,cGljdHVyZQ==';
const files = new Map<string, { id: string; data: string }>();
const store = {
  S: { prof: {}, jrBackground: undefined as any },
  list: (key: string) => key === 'jr' ? [{ id: 1, date: '2026-11-20', html: '<p>Journal entry</p>' }] : [],
  setKey: vi.fn((_key: string, value: any) => { store.S.jrBackground = value; }),
};

vi.mock('@/lib/store', async (original) => ({
  ...(await original<any>()),
  useStore: () => store,
  shrinkImage: vi.fn(async () => ({ data: imageData, th: imageData })),
  attDB: {
    put: vi.fn(async (file: { id: string; data: string }) => { files.set(file.id, file); }),
    get: vi.fn(async (id: string) => files.get(id)),
    remove: vi.fn(async (id: string) => { files.delete(id); }),
  },
}));

it('persists Journal background choices and reloads the uploaded image', async () => {
  localStorage.setItem('lifemgr-jr-paper', '0');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const option = (value: string) => {
    const select = host.querySelector<HTMLSelectElement>('.jr-background-settings select')!;
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    root.render(createElement(Journal));
  };
  try {
    await act(async () => root.render(createElement(Journal)));
    expect(host.querySelector('.jr-background-plain .journal-content')).toBeTruthy();
    const settings = [...host.querySelectorAll<HTMLButtonElement>('.sub button')].find((button) => button.textContent?.includes('Background'))!;
    await act(async () => settings.click());
    await act(async () => option('color'));
    const color = host.querySelector<HTMLInputElement>('input[type=color]')!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(color, '#152d44');
      color.dispatchEvent(new Event('input', { bubbles: true }));
      root.render(createElement(Journal));
    });
    expect(store.S.jrBackground).toMatchObject({ mode: 'color', color: '#152d44' });
    expect(host.querySelector<HTMLElement>('.jr-background-color')?.style.getPropertyValue('--jr-ink')).toBe('#fff');

    await act(async () => option('image'));
    const input = host.querySelector<HTMLInputElement>('input[type=file]')!;
    await act(async () => {
      Object.defineProperty(input, 'files', { value: [new File(['picture'], 'background.png', { type: 'image/png' })] });
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    expect(store.S.jrBackground).toMatchObject({ mode: 'image', image: { name: 'background.png' } });
    await act(async () => root.render(null));
    await act(async () => root.render(createElement(Journal)));
    const themed = host.querySelector<HTMLElement>('.jr-background-image')!;
    expect(themed.querySelector('.journal-content')).toBeTruthy();
    expect(themed.style.getPropertyValue('--jr-image')).toContain(imageData);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    localStorage.removeItem('lifemgr-jr-paper');
  }
});
