// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { printableCopy } from '@/lib/print';

const page = (html: string) => { const d = document.createElement('div'); d.innerHTML = html; return d; };

describe('printing a page', () => {
  it('removes controls, keeps content, and keeps masked values masked', () => {
    const c = printableCopy(page(`<div class="lbar"><button>Add</button></div><p class="hint">Tip</p><table><thead><tr><th class="selcol"></th><th>Name</th><th>Password</th><th>Ledger</th><th></th></tr></thead>
      <tbody><tr><td class="selcol"><input class="selck" type="checkbox"></td><td>Asha</td><td>••••</td><td><button class="fclear">Ledger</button></td><td class="ract"><button>✕</button></td></tr></tbody></table>`));
    expect(c.textContent).toContain('Asha');
    expect(c.textContent).toContain('••••');
    expect(c.querySelector('button, .lbar, .hint, .selck')).toBeNull();
    expect([...c.querySelectorAll('th')].map((t) => t.textContent)).toEqual(['Name', 'Password']);
  });
  it('prints only the ticked rows when some are ticked', () => {
    const c = printableCopy(page('<table><tbody><tr class="picked"><td>One</td></tr><tr><td>Two</td></tr></tbody></table>'));
    expect(c.textContent).toContain('One');
    expect(c.textContent).not.toContain('Two');
  });
  it('keeps a ticked In stock box ticked, and a tag as text', () => {
    const root = page('<label class="yn-tick"><input type="checkbox"> In stock</label><button class="tag">Friend</button>');
    root.querySelector('input')!.checked = true;
    const c = printableCopy(root);
    expect(c.querySelector('input')!.hasAttribute('checked')).toBe(true);
    expect(c.querySelector('span.tag')!.textContent).toBe('Friend');
  });
});
