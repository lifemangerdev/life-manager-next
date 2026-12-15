// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const { rows, patch } = vi.hoisted(() => {
  const rows: Record<string, any[]> = { wsub: [{ name: 'Psychology' }, { name: 'Economics' }] };
  const patch = vi.fn();
  return { rows, patch };
});
vi.mock('@/lib/store', async (original) => ({ ...(await original<any>()), useStore: () => ({ list: (key: string) => rows[key] || [], add() {}, patch }) }));

it('edits a word’s subjects from a gallery chip and saves only the subject field', async () => {
  const { WordSubjectChips } = await import('@/components/WordSubjectChips');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const word = { id: 7, word: 'Mindfulness', subj: ['Habits'] };
  try {
    await act(async () => root.render(h(WordSubjectChips, { word })));
    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Edit subject Habits for Mindfulness"]')!.click());

    const form = host.querySelector<HTMLFormElement>('form[aria-label="Edit subjects for Mindfulness"]')!;
    const input = form.querySelector<HTMLInputElement>('[role="combobox"]')!;
    await act(async () => input.focus());
    const option = [...form.querySelectorAll('[role="option"]')].find((item) => item.textContent === 'Psychology')!;
    await act(async () => option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })));
    await act(async () => form.querySelector<HTMLButtonElement>('[aria-label="Remove Habits"]')!.click());
    await act(async () => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));

    expect(patch).toHaveBeenCalledWith('word', 7, expect.objectContaining({ subj: ['Psychology'], edited: expect.any(String) }));
    expect(host.querySelector('form')).toBeNull();
  } finally {
    await act(async () => root.unmount());
    host.remove();
    patch.mockClear();
  }
});
