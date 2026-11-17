import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { expect, it, vi } from 'vitest';

function worker() {
  const handlers: Record<string, (e: any) => void> = {};
  const shell = new Response('<html>app</html>');
  const match = vi.fn(async (key: any) => key === '/' ? shell : undefined);
  runInNewContext(readFileSync('public/sw.js', 'utf8'), {
    self: { addEventListener: (name: string, fn: any) => { handlers[name] = fn; } },
    location: { origin: 'https://app.test' }, URL, Response,
    caches: { match }, fetch: vi.fn().mockRejectedValue(new Error('offline')),
  });
  return { fetch: handlers.fetch, shell };
}
it('uses the app shell only for offline navigation, never a missing asset', async () => {
  const w = worker();
  let response: Promise<Response> | undefined;
  const request = (path: string, mode: string) => w.fetch({ request: { url: `https://app.test${path}`, method: 'GET', mode }, respondWith: (p: Promise<Response>) => { response = p; } });
  request('/finance', 'navigate');
  expect(await response).toBe(w.shell);
  request('/missing.png', 'no-cors');
  expect((await response)!.type).toBe('error');
});
it('leaves API responses to the network', () => {
  const w = worker(), respondWith = vi.fn();
  w.fetch({ request: { url: 'https://app.test/api/test', method: 'GET' }, respondWith });
  expect(respondWith).not.toHaveBeenCalled();
});
