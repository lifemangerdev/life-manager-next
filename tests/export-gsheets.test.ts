// @vitest-environment jsdom
import { createElement as h, act, createRef } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it } from 'vitest';
import { registerSheet } from '@/lib/export';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

it('📊 Google Sheets copies the rows, then shows how to paste them into a new sheet', async () => {
  let copied = '';
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t: string) => { copied = t; } } });
  const off = registerSheet(() => ({ name: 'Places', head: ['Name', 'City'], rows: [['Oberoi', 'Gurugram'], ['Taj', 'Delhi']] }));
  const { ExportMenu } = await import('@/components/ExportMenu');
  const root = createRef<HTMLDivElement>();
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h('div', null, h('div', { ref: root }), h(ExportMenu, { root, title: 'Places' }))); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => /Google Sheets/.test(b.textContent || '')) as HTMLButtonElement).click(); await new Promise((r) => setTimeout(r, 60)); });
  expect(copied).toBe('Name\tCity\nOberoi\tGurugram\nTaj\tDelhi');
  const panel = el.querySelector('.xport-gs')!;
  expect(panel.textContent).toContain('Copied 2 rows');
  expect((panel.querySelector('a') as HTMLAnchorElement).href).toBe('https://sheets.new/');
  expect(panel.textContent).toContain('press Ctrl + V');
  off();
});
