// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { cleanHtml, journalDueTasks, journalTickNext, journalTickPatch } from '@/components/pages/planner';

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
  expect(out).toMatch(/data-jr-tick="todo:2"[^>]*data-state="done"/);
  expect(out).toMatch(/data-jr-tick="todo:1"[^>]*data-state="open"/);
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

it('lists goals due that day too, each with a tick box', () => {
  const out = journalDueTasks('<h3>✨ What I want to achieve by end of today?</h3>', '2026-11-11', [], [{ id: 9, title: 'Run 10K', by: '2026-11-11', status: 'In progress' }, { id: 10, title: 'Later', by: '2026-12-01' }]);
  expect(out).toContain('data-jr-tick="goal:9"');
  expect(out).toContain('data-m="goal:9" data-go="goals/x"');
  expect(out).not.toContain('Later');
});

it('ticked is Completed; unticked goes back to how it was (In progress), else Not started', () => {
  expect(journalTickPatch('todo', { status: 'In progress' }, true)).toMatchObject({ status: 'Completed', done: true, preDone: 'In progress' });
  expect(journalTickPatch('todo', { status: 'Completed', preDone: 'In progress' }, false)).toMatchObject({ status: 'In progress', done: false });
  expect(journalTickPatch('todo', { status: 'Completed' }, false)).toMatchObject({ status: 'Not started', done: false });
  expect(journalTickPatch('goal', { status: 'Not started' }, true)).toMatchObject({ status: 'Completed' });
  expect(journalTickPatch('goal', { status: 'Not started' }, true)).not.toHaveProperty('done');
  expect(journalTickPatch('goal', { status: 'Completed', start: '2026-11-01' }, false)).toMatchObject({ status: 'In progress' });
});

it('a tick box steps: empty → ✓ Completed → ✕ missed (just a mark, the status goes back) → empty', () => {
  const d = '2026-11-11';
  const done = journalTickNext('todo', { status: 'In progress' }, 'open', d);
  expect(done).toMatchObject({ status: 'Completed', done: true, missedOn: '' });
  const miss = journalTickNext('todo', { status: 'Completed', preDone: 'In progress' }, 'done', d);
  expect(miss).toMatchObject({ status: 'In progress', done: false, missedOn: d });
  const clear = journalTickNext('todo', { status: 'In progress', missedOn: d }, 'miss', d);
  expect(clear.missedOn).toBe('');
  expect(clear).not.toHaveProperty('status');
  // shown as ✕ on that day's entry only
  const html = '<h3>✨ What I want to achieve by end of today?</h3>';
  const t = [{ id: 7, text: 'Pay rent', due: d, status: 'Not started', missedOn: d }];
  expect(journalDueTasks(html, d, t)).toMatch(/data-state="miss"[^>]*>✕</);
});
