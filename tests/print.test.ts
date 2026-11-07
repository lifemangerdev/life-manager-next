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

describe('printing sub-activities', () => {
  it('keeps them, with their ticks, and prints folded ones in full', () => {
    const c = printableCopy(page(`<div class="sub"><button>Tab</button></div><table><tbody>
      <tr><td>Gym</td><td><ul class="chk-view"><li><label><button class="chk-cyc on"></button><span class="chk-t">Warm up</span></label></li><li class="sub"><label><button class="chk-cyc miss"></button><span class="chk-t">Stretch</span></label></li></ul></td></tr>
      <tr><td>Run</td><td><div class="chk-wrap"><div class="chk-view chk-folded"><button class="chk-fold">▸ 0/2</button></div><ul class="chk-view chk-print" hidden><li>☐ Lap one</li><li class="sub">☐ Lap two</li></ul></div></td></tr></tbody></table>`));
    expect(c.querySelector('div.sub')).toBeNull();
    expect(c.textContent).toContain('✓Warm up');
    expect(c.textContent).toContain('✕Stretch');
    expect(c.textContent).toContain('Lap two');
    expect(c.querySelector('.chk-folded')).toBeNull();
    expect(c.querySelector('[hidden]')).toBeNull();
  });
});
