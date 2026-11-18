// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const added: any[] = [];
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => (k === 'biz' ? [{ id: 7, name: 'Owala Kitchen', status: 'Active' }] : []), add: (k: string, r: any) => added.push([k, r]), del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🏢 Which business / job is needed whenever a row is Work (to-dos, goals, …)', async () => {
  for (const k of ['todo', 'goal', 'exp', 'bud']) {
    const b = C[k].f.find((f) => f.n === 'biz' && f.showWhen?.[0] === 'share');
    if (!b) continue;
    const fd = new FormData(); fd.set('share', 'Work');
    expect(b.needWhen?.(fd), k).toBe(true);
    fd.set('share', 'Personal');
    expect(b.needWhen?.(fd), k).toBe(false);
  }
});

