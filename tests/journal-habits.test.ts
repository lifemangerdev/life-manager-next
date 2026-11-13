// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { addHabits } from '@/components/pages/planner';

const d = '2026-11-10';
const habs = [
  { id: 1, name: 'Meditate', freq: 'Daily', log: { [d]: 1 } },
  { id: 2, name: 'Run', freq: 'Daily', log: { [d]: 'x' } },
  { id: 3, name: 'Read <b>book</b>', freq: 'Daily', log: {} },
  { id: 4, name: 'Old habit', arch: true, log: { [d]: 1 } },
];

it('🔥 the journal’s habit heading lists that day’s habits: done, missed, not marked', () => {
  const html = addHabits('<h2>🔥 Habit tracker status</h2><p><br></p><h2>🙏 Gratitude</h2><p>x</p>', d, habs);
  const box = document.createElement('div'); box.innerHTML = html;
  const items = [...box.querySelectorAll('.jr-habits li')].map((li) => li.textContent);
  expect(items[0]).toBe('✅ Meditate · Done');
  expect(items).toContain('❌ Run · Missed');
  expect(items).toContain('⏳ Read <b>book</b> · Not marked'); // a name stays text, never markup
  expect(items.join('|')).not.toContain('Old habit');
  expect(box.querySelector('.jr-habits-sum')!.textContent).toBe('1 of 3 done');
  // it sits under the habit heading, before the next one
  expect(box.querySelector('h2')!.nextElementSibling!.className).toBe('jr-habits-sum');
  expect(box.querySelector('.jr-habits')!.nextElementSibling!.tagName).toBe('H2');
});

it('keeps what was written under the heading, and leaves entries without it alone', () => {
  const html = addHabits('<h3>🔥 Habit tracker status</h3><p>Skipped the run: knee pain</p>', d, habs);
  const box = document.createElement('div'); box.innerHTML = html;
  expect(box.querySelector('.jr-habits')!.nextElementSibling!.textContent).toBe('Skipped the run: knee pain');
  const plain = '<h2>🙏 Gratitude</h2><p>x</p>';
  expect(addHabits(plain, d, habs)).toBe(plain);
  expect(addHabits('<h2>🔥 Habits</h2>', d, [])).toContain('No habits due that day.');
});
