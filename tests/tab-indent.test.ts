// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';

it('⇥ Tab while typing: an indent in ordinary text, a nested line in a list; other keys and other boxes untouched', async () => {
  const { tabIndent } = await import('@/components/pages/planner');
  const cmds: [string, any][] = [];
  (document as any).execCommand = (c: string, _u: boolean, v?: any) => { cmds.push([c, v]); return true; };
  const ed = document.createElement('div'); ed.setAttribute('contenteditable', 'true'); ed.innerHTML = '<p>Morning walk</p><ul><li>Milk</li></ul>'; document.body.append(ed);
  const caret = (n: Node, at: number) => { const r = document.createRange(); r.setStart(n, at); r.collapse(true); const s = getSelection()!; s.removeAllRanges(); s.addRange(r); };
  const ev = (key: string, shiftKey = false) => ({ key, shiftKey, altKey: false, ctrlKey: false, metaKey: false, preventDefault: vi.fn() });
  caret(ed.querySelector('p')!.firstChild!, 0);
  const tab = ev('Tab');
  expect(tabIndent(tab)).toBe(true);
  expect(tab.preventDefault).toHaveBeenCalled();
  expect(cmds.at(-1)).toEqual(['insertText', '  ']);
  caret(ed.querySelector('li')!.firstChild!, 0);
  tabIndent(ev('Tab')); expect(cmds.at(-1)![0]).toBe('indent');
  tabIndent(ev('Tab', true)); expect(cmds.at(-1)![0]).toBe('outdent');
  expect(tabIndent(ev('a'))).toBe(false);
  const plain = document.createElement('input'); document.body.append(plain); plain.value = 'x';
  caret(document.body, 0);
  expect(tabIndent(ev('Tab'))).toBe(false); // not in an editor: Tab moves on as usual
});

it('🔤 the journal editor has no spelling check', async () => {
  const { readFileSync } = await import('node:fs');
  expect(readFileSync('components/pages/planner.tsx', 'utf8')).toMatch(/className="ed rt[^"]*"[^>]*spellCheck=\{false\}[^>]*How was your day/);
});
