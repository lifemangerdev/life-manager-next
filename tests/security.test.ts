// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { inertBox } from '@/lib/links';

it('HTML read in an inert box cannot run', async () => {
  const ran = vi.fn();
  (window as any).__ran = ran;
  const box = inertBox();
  box.innerHTML = '<img src="x" onerror="window.__ran()"><script>window.__ran()</script>';
  await new Promise((r) => setTimeout(r, 30));
  expect(ran).not.toHaveBeenCalled();
  expect(box.ownerDocument).not.toBe(document);
});

it('cleaned HTML keeps formatting and drops anything that could run', async () => {
  const { cleanHtml } = await import('@/components/pages/planner');
  const out = cleanHtml('<b onclick="x()">Hi</b><img src=x onerror=x()><script>x()</script><svg onload=x()></svg><a href="javascript:x()">y</a><iframe src="//x"></iframe>');
  expect(out).toContain('<b>Hi</b>');
  expect(out).not.toMatch(/onclick|onerror|onload|script|javascript|iframe|svg|<img/i);
});

it('the site sends its security headers, in the web build only', async () => {
  vi.stubEnv('MOBILE', '');
  const cfg = (await import('../next.config.mjs')).default as any;
  const [{ headers }] = await cfg.headers();
  const get = (k: string) => headers.find((h: any) => h.key === k)?.value;
  expect(get('X-Frame-Options')).toBe('DENY');
  expect(get('X-Content-Type-Options')).toBe('nosniff');
  expect(get('Content-Security-Policy')).toContain("frame-ancestors 'none'");
  expect(get('Permissions-Policy')).toContain('microphone=(self)');
  expect(cfg.poweredByHeader).toBe(false);
});

it('scripts from the CDN are pinned to an exact file', () => {
  for (const f of ['lib/export.ts', 'lib/gender-guess.ts']) expect(readFileSync(f, 'utf8')).toMatch(/s\.integrity = 'sha384-[A-Za-z0-9+/=]{64}'/);
});

it('no secret keys are referred to in code that reaches the browser', () => {
  for (const f of ['lib/supabase.ts', 'lib/store.tsx']) expect(readFileSync(f, 'utf8')).not.toMatch(/service_role|SERVICE_ROLE|sk-ant/);
});
