import { existsSync, readFileSync } from 'fs';
import { expect, it } from 'vitest';
import config from '../capacitor.config';

it('the Android app opens the live site (updates need no new APK), with an offline page bundled', () => {
  expect(config.server?.url).toBe('https://life-manager-next.vercel.app');
  expect(config.server?.cleartext).toBe(false);
  expect(config.server?.errorPath).toBe('offline.html');
  // bundled into out/ from public/ by the mobile build
  expect(existsSync('public/offline.html')).toBe(true);
  expect(readFileSync('public/offline.html', 'utf8')).toContain('https://life-manager-next.vercel.app/');
});
