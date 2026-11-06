import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

it('Manage habits adds sub-habits with ↳＋ Sub-habit, not by asking “Sub-habit of” in the form', () => {
  const src = readFileSync('components/pages/planner.tsx', 'utf8');
  const hab = src.slice(src.indexOf('k="hab"'), src.indexOf('childLabel="sub-habit"'));
  expect(hab).toContain("formHide={['parent']}");
  expect(hab).toContain('parentField="parent"');
  expect(readFileSync('components/Crud.tsx', 'utf8')).toContain('className="subbtn-l"');
});
