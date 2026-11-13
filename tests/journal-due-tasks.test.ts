// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { cleanHtml, journalDueTasks } from '@/components/pages/planner';

it('links only the entry date’s tasks, including completed tasks, without replacing written plans', () => {
  const html = '<h3>✨ What I want to achieve by end of today?</h3><p>My own plan</p><h2>Evening</h2>';
  const tasks = [
    { id: 1, text: 'Write <report>', due: '2026-11-11', dueT: '09:00' },
    { id: 2, text: 'Finished task', due: '2026-11-11', status: 'Completed' },
    { id: 3, text: 'Tomorrow task', due: '2026-11-12' },
    { id: 4, text: 'Archived task', due: '2026-11-11', arch: true },
    { id: 5, text: 'Undated task' },
  ];
  const out = journalDueTasks(html, '2026-11-11', tasks);
  expect(out).toContain('data-m="todo:1"');
  expect(out).toContain('Write &lt;report&gt;');
  expect(out).toContain('✅');
  expect(out).toContain('My own plan');
  expect(out).not.toContain('Tomorrow task');
  expect(out).not.toContain('Archived task');
  expect(out).not.toContain('Undated task');
  const refreshed = journalDueTasks(cleanHtml(out), '2026-11-12', tasks);
  expect(refreshed.match(/data-jr-due="1"/g)).toHaveLength(1);
  expect(refreshed).toContain('Tomorrow task');
  expect(refreshed).not.toContain('Write &lt;report&gt;');
  expect(refreshed).toContain('My own plan');
});

it('adds the section to older entries and shows an empty state', () => {
  const out = journalDueTasks('<h2>🌙 Evening Reflection</h2><p>Notes</p>', '2026-11-11', []);
  expect(out).toContain('No tasks due on this day.');
  expect(out.indexOf('What I want')).toBeLessThan(out.indexOf('Evening Reflection'));
  expect(out).toContain('<p>Notes</p>');
});
