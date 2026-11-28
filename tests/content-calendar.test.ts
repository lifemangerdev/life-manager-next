// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

const store = vi.hoisted(() => {
  const events = [{ id: 1, title: 'Team meeting', date: '2026-11-28', share: 'Work' }];
  return {
    S: { prof: {}, me: {} },
    list: (key: string) => key === 'ev' ? events : [],
    add: (_key: string, row: typeof events[number]) => { events.push(row); },
  };
});
vi.mock('@/lib/store', async (original) => ({ ...(await original<object>()), useStore: () => store }));
vi.mock('@/lib/scope', async (original) => ({ ...(await original<object>()), useScope: () => 'work' }));
vi.mock('@/lib/util', async (original) => ({ ...(await original<object>()), today: () => '2026-11-28' }));

it('shares content events between Marketing and the app calendar', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) as any;
  const { Marketing } = await import('@/components/pages/marketing');
  const { Calendar } = await import('@/components/pages/planner');
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  const open = async (label: string) => {
    const button = [...container.querySelectorAll('button')].find((b) => b.textContent?.includes(label));
    expect(button).toBeDefined();
    await act(async () => button!.click());
  };
  const submitEvent = async (title: string, markContent = false) => {
    const input = document.querySelector<HTMLInputElement>('form input[name="title"]')!;
    input.value = title;
    input.form!.querySelector<HTMLInputElement>('input[name="time"]')!.value = '10:00';
    await act(async () => input.form!.querySelector<HTMLInputElement>('input[name="biz"]')!.click());
    if (markContent) input.form!.querySelector<HTMLInputElement>('input[name="content"]')!.checked = true;
    await act(async () => { input.form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    expect(document.contains(input.form)).toBe(false);
  };

  try {
    await act(async () => root.render(h(Marketing)));
    await open('Content Calendar');
    expect(container.querySelector('.cal')?.textContent).not.toContain('Team meeting');
    await open('Add content');
    await submitEvent('Newsletter');
    expect(store.list('ev')).toContainEqual(expect.objectContaining({ title: 'Newsletter', date: '2026-11-28', content: true, share: 'Work' }));
    // The mock store mutates its rows without notifying React subscribers.
    await act(async () => root.render(h(Marketing)));
    expect(container.querySelector('.cal')?.textContent).toContain('Newsletter');

    await act(async () => root.render(h(Calendar)));
    expect(container.querySelector('.cal')?.textContent).toContain('Newsletter');
    expect(container.querySelector('.cal')?.textContent).toContain('Team meeting');
    await open('Add event');
    await submitEvent('Product launch', true);

    await act(async () => root.render(h(Marketing)));
    expect(container.querySelector('.cal')?.textContent).toContain('Product launch');
  } finally {
    await act(async () => root.unmount());
    container.remove();
    history.replaceState(null, '', '/');
  }
});
