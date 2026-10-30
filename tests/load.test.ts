import { describe, expect, it } from 'vitest';

// the pages import each other in circles: this catches a load order that would crash the app on opening
describe('the app loads', () => {
  it('Shell, then every page loaded on demand', async () => {
    const shell = await import('@/components/Shell');
    expect(Object.keys(shell).length).toBeGreaterThan(0);
    for (const load of [
      () => import('@/components/pages/work'), () => import('@/components/pages/lists'), () => import('@/components/pages/goals'), () => import('@/components/pages/people'),
      () => import('@/components/pages/photos'), () => import('@/components/pages/notes'), () => import('@/components/pages/docs'), () => import('@/components/pages/settings'),
    ]) expect(Object.keys(await load()).length).toBeGreaterThan(0);
  }, 60000);
});
