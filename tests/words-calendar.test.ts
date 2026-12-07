// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { fmtDate } from '@/lib/util';

const rows: Record<string, any[]> = {
  word: [
    { id: 1, word: 'Serendipity', created: '2026-12-02', doneOn: '2026-12-04', status: 'Mastered', pos: 'Noun', picTried: true },
    { id: 2, word: 'Limerence', created: '2026-12-04', status: 'Mastered', pos: 'Noun', picTried: true },
  ],
  wtpl: [{ id: 1, name: 'Default', def: true }],
};
vi.mock('@/lib/store', async (original) => ({
  ...(await original<object>()),
  useStore: () => ({ S: {}, list: (key: string) => rows[key] || [], patch() {}, setKey() {} }),
}));

it('shows created and mastered dates independently and opens the selected word', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear();
  const { Words } = await import('@/components/pages/lists');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 4, 12));
  try {
    await act(async () => root.render(h(Words)));
    const view = [...host.querySelectorAll('button')].find((button) => button.textContent?.includes('Calendar'))!;
    await act(async () => { view.click(); });
    const calendar = host.querySelector('section[aria-label="Words calendar"]')!;
    expect(calendar.querySelector('time[datetime="2026-12-02"]')?.closest('button')?.getAttribute('data-past')).toBe('true');
    expect(calendar.querySelector('time[datetime="2026-12-04"]')?.closest('button')?.hasAttribute('data-past')).toBe(false);
    expect(calendar.querySelector('time[datetime="2026-12-05"]')?.closest('button')?.hasAttribute('data-past')).toBe(false);
    const getDay = () => [...calendar.querySelectorAll('button')].find((button) =>
      button.getAttribute('aria-label')?.startsWith(fmtDate('2026-12-04')))!.textContent;
    const [created, mastered] = calendar.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
    expect(getDay()).toContain('Serendipity');
    expect(getDay()).toContain('Limerence');
    await act(async () => { created.click(); });
    expect(getDay()).toContain('Serendipity');
    expect(getDay()).not.toContain('Limerence');
    await act(async () => { mastered.click(); });
    expect(getDay()).toBe('4');
    await act(async () => { mastered.click(); });
    const word = [...host.querySelectorAll<HTMLButtonElement>('button.lk')].find((button) => button.textContent === 'Serendipity')!;
    await act(async () => { word.click(); });
    expect(document.querySelector('[role="dialog"]')?.textContent || '').toContain('Serendipity');
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.useRealTimers();
  }
});

it('shows subject counts and daily averages across calendar days with and without activity', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const { Words } = await import('@/components/pages/lists');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const original = rows.word;
  rows.word = [
    { id: 1, word: 'Serendipity', subj: ['Psychology', 'psychology', 'Language'], date: '2026-12-01', doneOn: '2026-12-04', status: 'Mastered', picTried: true, pos: 'Noun' },
    { id: 2, word: 'Limerence', subj: 'Psychology', date: '2026-12-01', status: 'Learning', picTried: true, pos: 'Noun' },
    { id: 3, word: 'Sonder', date: '2026-12-31', status: 'Mastered', picTried: true, pos: 'Noun' },
    { id: 4, word: 'Archive', subj: ['Ignored'], date: '2026-12-01', arch: true, picTried: true, pos: 'Noun' },
  ];
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 4, 12));
  try {
    await act(async () => root.render(h(Words)));
    await act(async () => [...host.querySelectorAll('button')].find((button) => button.textContent?.includes('Analytics'))!.click());
    expect(host.querySelector('[role="img"][aria-label^="Psychology: 2,"]')).toBeTruthy();
    expect(host.querySelector('[role="img"][aria-label^="Language: 1,"]')).toBeTruthy();
    expect(host.querySelector('[role="img"][aria-label^="No subject: 1,"]')).toBeTruthy();
    expect(host.textContent).not.toContain('Ignored');
    expect([...host.querySelectorAll('.stat')].map((stat) => stat.textContent)).toEqual(expect.arrayContaining([
      'Average learned per day0.50',
      'Average mastered per day0.25',
    ]));
    const table = host.querySelector('table[aria-label="Words learned and mastered by date"]')!;
    expect([...table.querySelectorAll('tbody tr')].map((tr) => [
      tr.querySelector('time')?.dateTime, ...[...tr.querySelectorAll('td')].map((td) => td.textContent),
    ])).toEqual([['2026-12-04', '0', '1'], ['2026-12-01', '2', '0']]);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    rows.word = original;
    vi.useRealTimers();
  }
});

it('opens the spiderweb, focuses a subject, and opens a related word', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const { Words } = await import('@/components/pages/lists');
  const original = rows.word;
  const originalSubjects = rows.wsub;
  rows.wsub = [{ id: 1, name: 'Economics' }, { id: 2, name: 'Statistics' }];
  const previousUrl = location.href;
  history.replaceState(null, '', location.pathname);
  rows.word = [
    { id: 1, word: 'Inflation', subj: ['Economics'], pos: 'Noun', picTried: true },
    { id: 2, word: 'GDP', subj: ['economics', 'Statistics'], pos: 'Noun', picTried: true },
    { id: 3, word: 'Median', subj: 'Statistics', pos: 'Noun', picTried: true },
    { id: 4, word: 'Unassigned', pos: 'Noun', picTried: true },
  ];
  const context = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  try {
    await act(async () => root.render(h(Words)));
    await act(async () => [...host.querySelectorAll('button')].find((button) => button.textContent?.includes('Spiderweb'))!.click());
    const web = host.querySelector('[aria-label="Word spiderweb"]')!;
    const node = (label: string) => web.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`);
    const word = node('Open word: GDP')!;
    expect(word.querySelector('.word-web-label')).toHaveProperty('textContent', 'GDP');
    expect(word.dataset.labelSide).toMatch(/^(left|right)$/);
    expect(node('Open word: Unassigned')).toBeNull();
    const control = (label: string) => [...web.querySelectorAll<HTMLButtonElement>('button')]
      .find((button) => button.textContent?.endsWith(label))!;
    const plane = web.querySelector<HTMLElement>('.word-web-plane')!;
    await act(async () => control('Zoom in').click());
    expect(plane.style.transform).toContain('scale(1.25)');
    await act(async () => control('Zoom out').click());
    expect(plane.style.transform).toContain('scale(1)');
    await act(async () => control('Zoom out').click());
    expect(control('Zoom out').disabled).toBe(true);
    await act(async () => control('Reset view').click());
    expect(plane.style.transform).toContain('scale(1)');
    const frame = web.querySelector<HTMLElement>('.word-web-frame')!;
    vi.spyOn(frame, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 400, height: 240 } as DOMRect);
    const moveFinger = (target: Element, type: string, pointerId: number, x: number) => target.dispatchEvent(Object.assign(
      new MouseEvent(type, { bubbles: true, button: 0, clientX: x, clientY: 120 }),
      { pointerId, pointerType: 'touch' },
    ));
    await act(async () => {
      moveFinger(word, 'pointerdown', 1, 150);
      moveFinger(frame, 'pointerdown', 2, 250);
      moveFinger(frame, 'pointermove', 2, 300);
    });
    expect(plane.style.transform).toContain('scale(1.5)');
    await act(async () => moveFinger(frame, 'pointermove', 2, 225));
    expect(plane.style.transform).toContain('scale(0.75)');
    await act(async () => {
      moveFinger(frame, 'pointerup', 2, 225);
      moveFinger(frame, 'pointerup', 1, 150);
      word.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    });
    expect(host.querySelector('[role="dialog"]')).toBeNull();
    await act(async () => node('Focus subject: Economics')!.click());
    expect(node('Open word: Inflation')).toBeTruthy();
    expect(node('Open word: Median')).toBeNull();
    expect(node('Focus subject: Statistics')).toBeTruthy();
    await act(async () => node('Open word: GDP')!.click());
    expect(host.querySelector('[role="dialog"]')?.textContent).toContain('GDP');
  } finally {
    await act(async () => root.unmount());
    host.remove();
    context.mockRestore();
    rows.word = original;
    rows.wsub = originalSubjects;
    localStorage.removeItem('lifemgr-view-word');
    history.replaceState(null, '', previousUrl);
  }
});
