import { readFileSync } from 'fs';
import { expect, it } from 'vitest';

it('every page the app routes to is also one it loads', () => {
  const src = readFileSync('components/Shell.tsx', 'utf8');
  const groups = [...src.matchAll(/const \{([^}]+)\} = many\('(\w+)', \[([^\]]+)\]\)/g)];
  expect(groups.length).toBeGreaterThan(3);
  for (const [, names, mod, loaded] of groups) {
    const list = (s: string) => s.split(',').map((x) => x.trim().replace(/'/g, '')).filter(Boolean).sort();
    expect(list(loaded), mod).toEqual(list(names));
  }
});
