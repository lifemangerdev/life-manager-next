// @vitest-environment jsdom
import { act, createElement, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

const initial = [
  { id: 1, title: 'Typography', status: 'Learning', doingFor: ['love'] },
  { id: 2, title: 'Prototyping', status: 'Learning', doingFor: ['love'] },
  { id: 3, title: 'Bookkeeping', status: 'Have it', doingFor: ['money'] },
  { id: 4, title: 'Accounting', status: 'Have it', doingFor: ['money'] },
];
let skills: any[] = initial;
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; };
const patch = vi.fn((k: string, id: number, changes: any) => {
  if (k !== 'sk') return;
  skills = skills.map((s) => (s.id === id ? { ...s, ...changes } : s));
  listeners.forEach((cb) => cb());
});
vi.mock('@/lib/store', async (original) => ({
  ...await original<object>(),
  useStore: () => {
    useSyncExternalStore(subscribe, () => skills, () => skills);
    return {
      S: { prof: {}, me: {} },
      list: (key: string) => (key === 'sk' ? skills : []),
      add() {}, del() {}, patch, setKey() {}, replaceAll() {}, vault: 'off',
    };
  },
}));

const setup = (view = 'gallery') => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  localStorage.setItem('lifemgr-view-sk', view);
  const host = document.body.appendChild(document.createElement('div'));
  return { host, root: createRoot(host) };
};
const starOf = (host: HTMLElement, title: string) =>
  [...host.querySelectorAll<HTMLButtonElement>('.role-star')].find((b) => b.getAttribute('aria-label')?.endsWith(` ${title}`))!;

it('shows a star on every skill in gallery view and allows max 1 star per sub-tab', async () => {
  skills = initial.map((s) => ({ ...s }));
  const { host, root } = setup('gallery');
  try {
    const { Skills } = await import('@/components/pages/lists');
    await act(async () => root.render(createElement(Skills)));
    await act(async () => [...host.querySelectorAll<HTMLButtonElement>('[aria-label="Skills grouping"] button')]
      .find((b) => b.textContent === 'Learning status')!.click());
    await act(async () => [...host.querySelectorAll<HTMLButtonElement>('[aria-label="Skills by learning status"] button')]
      .find((b) => b.textContent?.startsWith('Learning ('))!.click());
    // Gallery cards show one star next to each skill's name (not hidden in the hover action bar)
    const cards = [...host.querySelectorAll<HTMLElement>('.ccard')];
    expect(cards).toHaveLength(2);
    expect(cards.map((c) => c.querySelectorAll('.role-star').length)).toEqual([1, 1]);
    expect(cards.every((c) => c.querySelector('h4 .role-star'))).toBe(true);

    await act(async () => starOf(host, 'Typography').click());
    expect(skills.find((s) => s.id === 1)!.star).toBe(true);
    expect(starOf(host, 'Typography').getAttribute('aria-pressed')).toBe('true');

    await act(async () => starOf(host, 'Prototyping').click());
    expect(skills.find((s) => s.id === 1)!.star).toBe(false);
    expect(skills.find((s) => s.id === 2)!.star).toBe(true);

    // A star in the "Have it" sub-tab is independent of the Learning star
    await act(async () => [...host.querySelectorAll<HTMLButtonElement>('[aria-label="Skills by learning status"] button')]
      .find((b) => b.textContent?.startsWith('master ('))!.click());
    expect(host.querySelectorAll('.ccard')).toHaveLength(2);
    await act(async () => starOf(host, 'Bookkeeping').click());
    expect(skills.find((s) => s.id === 2)!.star).toBe(true);
    expect(skills.find((s) => s.id === 3)!.star).toBe(true);
    await act(async () => starOf(host, 'Accounting').click());
    expect(skills.find((s) => s.id === 3)!.star).toBe(false);
    expect(skills.find((s) => s.id === 4)!.star).toBe(true);
    expect(skills.find((s) => s.id === 2)!.star).toBe(true);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    skills = initial;
    localStorage.removeItem('lifemgr-view-sk');
    vi.unstubAllGlobals();
  }
});

it('shows the star in table, list, and by-group views', async () => {
  const { Skills } = await import('@/components/pages/lists');
  for (const view of ['table', 'list']) {
    skills = initial.map((s) => ({ ...s }));
    const { host, root } = setup(view);
    try {
      await act(async () => root.render(createElement(Skills)));
      const stars = [...host.querySelectorAll<HTMLButtonElement>('.role-star')];
      expect(stars).toHaveLength(4);
      expect(stars.every((s) => s.classList.contains('sk-star'))).toBe(true);
      await act(async () => starOf(host, 'Typography').click());
      expect(starOf(host, 'Typography').getAttribute('aria-pressed')).toBe('true');
      expect(starOf(host, 'Prototyping').getAttribute('aria-pressed')).toBe('false');
    } finally {
      await act(async () => root.unmount());
      host.remove();
    }
  }
  skills = initial.map((s) => ({ ...s }));
  const { host, root } = setup('table');
  try {
    await act(async () => root.render(createElement(Skills)));
    await act(async () => [...host.querySelectorAll<HTMLButtonElement>('button')]
      .find((b) => b.textContent?.includes('By group'))!.click());
    expect(host.querySelectorAll('.role-star')).toHaveLength(4);
    await act(async () => starOf(host, 'Typography').click());
    await act(async () => starOf(host, 'Prototyping').click());
    expect(skills.find((s) => s.id === 1)!.star).toBe(false);
    expect(skills.find((s) => s.id === 2)!.star).toBe(true);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    localStorage.removeItem('lifemgr-view-sk');
    skills = initial;
    vi.unstubAllGlobals();
  }
});
