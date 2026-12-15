// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { ButtonTooltips } from '@/components/ButtonTooltips';

it('preserves existing tooltips and labels new and updated buttons', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.body.appendChild(document.createElement('div'));
  const controls = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  controls.innerHTML = `
    <button id="save">Save</button>
    <button id="edit" aria-label="Edit entry">✏️</button>
    <button id="close" title="Close this dialog">✕</button>
    <button id="print" disabled>🖨️</button>
    <button class="tbb" id="bold" data-tip="Bold">B</button>
  `;

  try {
    await act(async () => root.render(createElement(ButtonTooltips)));
    const title = (id: string) => controls.querySelector('#' + id)?.getAttribute('title');
    expect(title('save')).toBe('Save');
    expect(title('edit')).toBe('Edit entry');
    expect(title('close')).toBe('Close this dialog');
    expect(title('print')).toBe('Print');
    expect(title('bold')).toBeNull();

    await act(async () => {
      controls.querySelector('#save')!.textContent = 'Saving…';
      controls.querySelector('#edit')!.setAttribute('aria-label', 'Edit activity');
      controls.insertAdjacentHTML('beforeend', '<span id="add-label">Add item</span><a id="add" role="button" aria-labelledby="add-label">+</a>');
    });
    expect(title('save')).toBe('Saving…');
    expect(title('edit')).toBe('Edit activity');
    expect(title('add')).toBe('Add item');
  } finally {
    await act(async () => root.unmount());
    host.remove();
    controls.remove();
    vi.unstubAllGlobals();
  }
});
