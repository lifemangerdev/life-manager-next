// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { PlaceLogger } from '@/components/pages/placeLogger';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const visits = [{ id: 1, place: 'Library', date: '2026-11-30' }];
const photo = 'https://example.com/asha.jpg';
const contacts = [{ id: 1, name: 'Asha Rao', cc: '+91', phone: '9000000000', photo: { url: photo } }];
vi.mock('@/lib/store', async (original) => ({
  ...(await original<any>()),
  useStore: () => ({
    S: { prof: {}, me: {} }, list: (key: string) => key === 'plog' ? visits : key === 'con' ? contacts : [],
    add() {}, del() {}, patch() {}, setKey() {}, vault: 'off',
  }),
}));

it.each([false, true])('opens Place logger in List view when mobile is %s, then remembers a new choice', async (mobile) => {
  vi.stubGlobal('matchMedia', () => ({ matches: mobile, addEventListener() {}, removeEventListener() {} }));
  localStorage.clear();
  localStorage.setItem('lifemgr-view-plog', 'table');
  localStorage.setItem('lifemgr-view-m-plog', 'gallery');

  const host = document.createElement('div');
  document.body.append(host);
  let root = createRoot(host);
  const viewButton = (label: string) => [...host.querySelectorAll<HTMLButtonElement>('[aria-label="View"] button')]
    .find((button) => button.textContent?.includes(label));
  try {
    await act(async () => root.render(createElement(PlaceLogger)));
    expect(viewButton('List')?.getAttribute('aria-pressed')).toBe('true');
    expect(host.querySelector('.lines')?.textContent).toContain('Library');
    await act(async () => viewButton('Table')?.click());
    await act(async () => root.unmount());
    root = createRoot(host);
    await act(async () => root.render(createElement(PlaceLogger)));
    expect(viewButton('Table')?.getAttribute('aria-pressed')).toBe('true');
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});

it('shows the contact photo and bracketed phone in the With field while saving the name', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  try {
    await act(async () => root.render(createElement(PlaceLogger)));
    await act(async () => host.querySelector<HTMLButtonElement>('button.addbtn')!.click());
    const withField = host.querySelector<HTMLElement>('[data-chips="with"]')!;
    const input = withField.querySelector<HTMLInputElement>('input')!;
    await act(async () => {
      input.focus();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, '900000');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const option = withField.querySelector<HTMLElement>('[role="option"]')!;
    expect(option.textContent).toBe('Asha Rao (+91 9000000000)');
    expect(option.firstElementChild?.getAttribute('src')).toBe(photo);
    await act(async () => option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
    const chip = withField.querySelector('.tag')!;
    expect(chip.firstElementChild?.getAttribute('src')).toBe(photo);
    expect(chip.textContent).toContain('Asha Rao (+91 9000000000)');
    expect(new FormData(input.form!).getAll('with')).toEqual(['Asha Rao']);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});
