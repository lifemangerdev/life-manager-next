// Build an isolated static checkout; cancellation never moves app/api out of the source tree.
import { cp, mkdir, mkdtemp, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
const root = process.cwd(), require = createRequire(join(root, 'package.json'));
require('@next/env').loadEnvConfig(root);
const staging = await mkdtemp(join(tmpdir(), 'life-manager-mobile-'));
let child;
const stop = (signal) => { child?.kill(signal); };
const interrupt = () => stop('SIGINT'), terminate = () => stop('SIGTERM');
process.once('SIGINT', interrupt); process.once('SIGTERM', terminate);
try {
  for (const file of ['app', 'components', 'lib', 'public', 'next.config.mjs', 'tsconfig.json', 'package.json', 'next-env.d.ts']) {
    await cp(join(root, file), join(staging, file), { recursive: true });
  }
  await rm(join(staging, 'app/api'), { recursive: true, force: true });
  await symlink(join(root, 'node_modules'), join(staging, 'node_modules'), 'dir');
  const status = await new Promise((ok, fail) => {
    child = spawn(process.execPath, [require.resolve('next/dist/bin/next'), 'build'], { cwd: staging, env: { ...process.env, MOBILE: '1', NEXT_DIST_DIR: '.next' }, stdio: 'inherit' });
    child.once('error', fail); child.once('exit', (code) => ok(code ?? 1));
  });
  if (status !== 0) process.exitCode = status;
  else {
    const output = resolve(root, 'out');
    await rm(output, { recursive: true, force: true });
    await mkdir(output, { recursive: true });
    await cp(join(staging, 'out'), output, { recursive: true });
  }
} finally {
  process.removeListener('SIGINT', interrupt); process.removeListener('SIGTERM', terminate);
  await rm(staging, { recursive: true, force: true });
}
