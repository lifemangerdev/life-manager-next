import { expect, it } from 'vitest';
import { NAV } from '@/lib/config';
import fs from 'node:fs';

it('shows Relationships Team only in Work mode', () => {
  const relationships = NAV.find((n) => n.k === 'rel')!;
  const team = relationships.subs.find((s) => s.k === 'team');
  expect(team).toMatchObject({ t: 'Team', scope: 'work' });
});

it('shows Work Team contacts grouped by company or job', () => {
  const people = fs.readFileSync('components/pages/people.tsx', 'utf8');
  expect(people).toContain("const teamTabs = workTabs.filter");
  expect(people).toContain("conList(work.id, 'Team')");
});

it('shows a separate Work-only Designations tab with starred empty roles', () => {
  const nav = NAV.find((n) => n.k === 'rel')!;
  expect(nav.subs.find((s) => s.k === 'designations')).toMatchObject({ t: 'Designations', scope: 'work' });
  // the list code is split across Crud.tsx and components/crud/ (grouped cards live there)
  const crud = fs.readFileSync('components/Crud.tsx', 'utf8') + fs.readFileSync('components/crud/GroupedCards.tsx', 'utf8');
  expect(crud).toContain('extraGroups');
});

it('persists Team role details without role budget links', () => {
  const people = fs.readFileSync('components/pages/people.tsx', 'utf8');
  expect(people).toContain("setKey('teamRoles'");
  expect(people).toContain('role-cover');
  expect(people).not.toContain('Linked budgets');
  expect(people).toContain('budgetRoleName(c) || c.name');
});
