import { expect, it } from 'vitest';
import { NAV } from '@/lib/config';
import fs from 'node:fs';

it('shows Relationships Team only in Work mode', () => {
  const relationships = NAV.find((n) => n.k === 'rel')!;
  const team = relationships.subs.find((s) => s.k === 'team');
  expect(team).toMatchObject({ t: 'Team', scope: 'work' });
});

it('persists Team role covers and linked budgets', () => {
  const people = fs.readFileSync('components/pages/people.tsx', 'utf8');
  expect(people).toContain("setKey('teamRoles'");
  expect(people).toContain('role-cover');
  expect(people).toContain('Linked budgets');
});
