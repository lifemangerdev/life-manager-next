// @vitest-environment jsdom
import { createElement as h, act, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = { con: [{ id: 7, name: 'Asha Rao' }], bk: [{ id: 3, title: 'Atomic Habits' }] };
const store: any = { S: { prof: {} }, list: (k: string) => rows[k] || [], add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

describe('@ mentions in rich text', () => {
  it('keeps a mention through cleaning, and nothing else of a link', async () => {
    const { cleanHtml } = await import('@/components/pages/planner');
    const out = cleanHtml('<p>Met <a class="mention" href="javascript:alert(1)" onclick="x()" data-m="con:7" data-go="rel/contacts" data-n="Asha Rao">👥 Asha Rao</a> and <a href="https://evil">here</a></p>');
    expect(out).toContain('data-m="con:7"');
    expect(out).toContain('data-go="rel/contacts"');
    expect(out).not.toContain('javascript');
    expect(out).not.toContain('onclick');
    expect(out).not.toContain('evil');
  });

  it('@ opens a menu that finds anything, and picking links it', async () => {
    (document as any).execCommand = vi.fn(() => true);
    const { useMention } = await import('@/components/pages/planner');
    function Ed() {
      const ref = useRef<HTMLDivElement>(null);
      const [onKey, menu] = useMention(ref);
      return h('div', null, h('div', { ref, contentEditable: true, suppressContentEditableWarning: true, onKeyDown: onKey, 'data-testid': 'ed' }), menu);
    }
    const el = document.createElement('div'); document.body.append(el);
    await act(async () => { createRoot(el).render(h(Ed)); });
    const ed = el.querySelector('[data-testid="ed"]') as HTMLElement;
    await act(async () => { ed.dispatchEvent(new KeyboardEvent('keydown', { key: '@', bubbles: true })); });
    const input = el.querySelector('.mention-menu input') as HTMLInputElement;
    expect(input).toBeTruthy();
    expect(el.textContent).toContain('Dated comment');
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    await act(async () => { set.call(input, 'asha'); input.dispatchEvent(new Event('input', { bubbles: true })); });
    const opt = [...el.querySelectorAll('.mention-menu li')].find((li) => li.textContent?.includes('Asha Rao')) as HTMLElement;
    expect(opt).toBeTruthy();
    await act(async () => { opt.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); });
    const call = (document.execCommand as any).mock.calls.find((c: any[]) => c[0] === 'insertHTML');
    expect(call[2]).toContain('data-m="con:7"');
    expect(call[2]).toContain('data-go="rel/contacts"');
    expect(el.querySelector('.mention-menu')).toBeNull();
  });
});
