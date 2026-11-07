import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';

vi.mock('next/font/google', () => ({ DM_Sans: () => ({ variable: 'b' }), Fraunces: () => ({ variable: 'd' }) }));

it('the landing page covers the app as it is now: nine areas, each with its icon', async () => {
  const { default: Landing } = await import('@/app/landing/page');
  const { ICONS } = await import('@/app/landing/art');
  const html = renderToString(h(Landing));
  for (const t of ['Money', 'People', 'Goals', 'Time', 'Health', 'Learning', 'Work', 'Records', 'Reminders']) {
    expect(html).toContain(`<h3>${t}</h3>`);
    expect(ICONS[t]).toBeTruthy();
  }
  for (const t of ['Eisenhower matrix', 'Drag cards', 'variations by colour or material', 'Read out loud', 'figures you follow', '@ links']) expect(html).toContain(t);
});
