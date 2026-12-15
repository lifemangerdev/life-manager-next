// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C, WORK_F } from '@/lib/config';
import { PickField, RefMany, refOpts } from '@/components/Crud';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const businessLogo = { url: 'https://example.com/studio.png' };
const jobLogo = { url: 'https://example.com/acme.png' };
const rows: Record<string, any[]> = {
  biz: [{ id: 9, name: 'Studio', logo: businessLogo }],
  wk: [{ id: 9, company: ' Acme ', role: 'Designer' }],
  ven: [{ name: 'ACME', logo: jobLogo }],
};
const list = (key: string) => rows[key] || [];
vi.mock('@/lib/store', async original => ({
  ...(await original<any>()),
  useStore: () => ({ list, add() {} }),
}));

it('shows business and employer logos in a multi-select and its selected chips', async () => {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const field = C.goal.f.find(f => f.n === 'biz')!;
  try {
    await act(async () => root.render(h('form', null, h(RefMany, { f: field, initial: [] }))));
    await act(async () => host.querySelector('input')!.focus());
    for (const [name, logo] of [['Studio', businessLogo], ['Acme', jobLogo]] as const) {
      const option = [...host.querySelectorAll('[role=option]')].find(el => el.textContent?.includes(name))!;
      expect(option.querySelector('img')?.getAttribute('src')).toBe(logo.url);
      await act(async () => option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
    }
    expect(new FormData(host.querySelector('form')!).getAll('biz')).toEqual(['9', 'wk:9']);
    expect([...host.querySelectorAll('.refms-chip img')].map(img => img.getAttribute('src'))).toEqual([businessLogo.url, jobLogo.url]);
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});

it('keeps the selected logo and the original IDs in a single work picker', async () => {
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const opts = refOpts(WORK_F, list);
  try {
    await act(async () => root.render(h('form', null, h(PickField, {
      name: 'work', label: 'Which business or job', none: '—', initial: 'biz:9', opts, showSelectedLogo: true,
    }))));
    expect(host.querySelector('.spick-selected-logo')?.getAttribute('src')).toBe(businessLogo.url);
    await act(async () => host.querySelector<HTMLInputElement>('[role=combobox]')!.focus());
    const option = [...host.querySelectorAll('[role=option]')].find(el => el.textContent?.includes('Acme'))!;
    expect(option.querySelector('img')?.getAttribute('src')).toBe(jobLogo.url);
    await act(async () => option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
    expect(host.querySelector('.spick-selected-logo')?.getAttribute('src')).toBe(jobLogo.url);
    expect(new FormData(host.querySelector('form')!).get('work')).toBe('9');
  } finally {
    await act(async () => root.unmount());
    host.remove();
  }
});
