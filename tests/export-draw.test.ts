// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';

const toCanvas = vi.fn(async (_el: HTMLElement, _o: any) => ({ toDataURL: () => 'data:image/png;base64,', width: 1, height: 1 }));
vi.mock('html-to-image', () => ({ toCanvas }));

it('🖼️ a PNG / PDF is drawn from the off-screen stage put back in place (else the picture comes out blank)', async () => {
  const { toPNG } = await import('@/lib/export');
  const el = document.createElement('div'); el.innerHTML = '<p>Oats</p>'; document.body.append(el);
  HTMLAnchorElement.prototype.click = () => {};
  expect(await toPNG(el, 'Ingredient list')).toBe('');
  expect(toCanvas.mock.calls[0][1].style).toMatchObject({ position: 'static', left: '0', top: '0' });
  expect(toCanvas.mock.calls[0][0].textContent).toContain('Oats');
});
