import { expect, it } from 'vitest';
import { NAV } from '@/lib/config';

it('shows Relationships Team only in Work mode', () => {
  const relationships = NAV.find((n) => n.k === 'rel')!;
  const team = relationships.subs.find((s) => s.k === 'team');
  expect(team).toMatchObject({ t: 'Team', scope: 'work' });
});
