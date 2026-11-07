import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { NAV } from '@/lib/config';
import { parseRoute } from '@/lib/slug';

describe('links inside the app', () => {
  it('every go="page:tab" and nav(…) goes to a page and tab that exist (Todo opens in Vision and Goals)', () => {
    const files = [...readdirSync('components').filter((f) => f.endsWith('.tsx')).map((f) => 'components/' + f), ...readdirSync('components/pages').map((f) => 'components/pages/' + f), ...readdirSync('lib').filter((f) => f.endsWith('.ts')).map((f) => 'lib/' + f)];
    const ok = (tab: string, sub: string) => tab === 'todo' || (!!NAV.find((x) => x.k === tab) && (!sub || NAV.find((x) => x.k === tab)!.subs.some((s) => s.k === sub) || sub === 'log'));
    const bad: string[] = [];
    for (const f of files) {
      const s = readFileSync(f, 'utf8');
      for (const m of s.matchAll(/go="([a-z]+):([a-z]+)"/g)) if (!ok(m[1], m[2])) bad.push(`${f}: ${m[0]}`);
      for (const m of s.matchAll(/\b(?:nav|go|navTo)\('([a-z]+)', '([a-z]+)'\)/g)) if (!ok(m[1], m[2])) bad.push(`${f}: ${m[0]}`);
    }
    expect(bad).toEqual([]);
    expect(readFileSync('components/Shell.tsx', 'utf8')).toContain("if (tab === 'todo') {");
  });
  it('an old /todo address opens Vision and Goals', () => {
    expect(parseRoute('/todo')).toEqual({ tab: 'goals', sub: 'x' });
  });
});
