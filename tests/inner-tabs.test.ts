import { readFileSync } from 'fs';
import { expect, it } from 'vitest';
import { INNER_TABS } from '@/lib/innerTabs';
import { slugify } from '@/lib/slug';
import { NAV } from '@/lib/config';

it('🔎 tabs inside pages are searchable and open directly (e.g. Diet › Food logger)', () => {
  expect(INNER_TABS).toContainEqual(['diet', 'x', 'Food logger', 'food-logger']);
  expect(INNER_TABS).toContainEqual(['health', 'x', 'Sleep', 'sleep']);
  const src = ['components/pages/health.tsx', 'components/pages/finance.tsx', 'components/pages/lists.tsx', 'components/pages/people.tsx', 'components/pages/timer.tsx', 'components/pages/settings.tsx', 'components/pages/work.tsx', 'components/pages/marketing.tsx', 'components/WorkPage.tsx']
    .map((f) => { try { return readFileSync(f, 'utf8'); } catch { return ''; } }).join('\n');
  for (const [sec, page, name, slug] of INNER_TABS) {
    expect(slugify(name), name).toBe(slug); // the address the tab answers to
    expect(NAV.find((n) => n.k === sec)?.subs.some((s) => s.k === page), `${sec}:${page}`).toBe(true);
    expect(src.includes(` ${name}', <`) || src.includes(` ${name}'`) || src.includes(` ${name} (`), name).toBe(true); // still a tab in the code
  }
  expect(readFileSync('components/Shell.tsx', 'utf8')).toContain('INNER_TABS.flatMap');
});
