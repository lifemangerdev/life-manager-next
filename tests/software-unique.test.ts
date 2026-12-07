// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { matchingSoftware } from '@/lib/software';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  sw: [
    { id: 1, name: 'Focus Timer', vendor: 'Blue   Labs', share: 'Work', arch: true },
    { id: 2, name: 'Focus Timer', vendor: 'Studio', share: 'Personal' },
  ],
  ven: [{ id: 8, name: 'Silver Labs' }],
};
const add = vi.fn(), patch = vi.fn();
const store = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add, patch, del() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (original) => ({ ...(await original<any>()), useStore: () => store }));

it('recognizes a software vendor through an older organization link', () => {
  const legacy = [{ id: 3, name: 'Focus Timer', fromVen: '8' }];
  expect(matchingSoftware(legacy, rows.ven, ' focus timer ', 'silver labs')).toBe(legacy[0]);
  expect(matchingSoftware(legacy, rows.ven, 'Focus Timer', 'Blue Labs')).toBeUndefined();
});

it('blocks the same software and vendor across lists, and permits a different vendor', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-sw', 'table');
  const { Crud, setFieldValue } = await import('@/components/Crud');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const form = () => host.querySelector<HTMLFormElement>('.modal-bg form')!;
  const fill = async (name: string, vendor: string) => act(async () => {
    setFieldValue(form().elements.namedItem('name') as HTMLInputElement, name);
    setFieldValue(form().elements.namedItem('vendor') as HTMLInputElement, vendor);
  });
  try {
    await act(async () => root.render(h(Crud, { k: 'sw', editable: true, filter: (row) => !row.arch })));
    await act(async () => host.querySelector<HTMLButtonElement>('.addbtn')!.click());
    await fill('  focus timer  ', ' blue labs ');
    await act(async () => form().requestSubmit());
    expect(host.querySelector('.modal-bg')?.textContent).toContain('already exists for blue labs');
    expect(add).not.toHaveBeenCalled();

    await fill('Focus Timer', 'Silver Labs');
    await act(async () => form().requestSubmit());
    expect(add).toHaveBeenCalledWith('sw', expect.objectContaining({ name: 'Focus Timer', vendor: 'Silver Labs' }));

    await act(async () => host.querySelector<HTMLButtonElement>('button[title="Edit"]')!.click());
    await fill('Focus Timer', 'Blue Labs');
    await act(async () => form().requestSubmit());
    expect(host.querySelector('.modal-bg')?.textContent).toContain('already exists for Blue Labs');
    expect(patch).not.toHaveBeenCalled();
    await fill('Focus Timer', 'Studio');
    await act(async () => form().requestSubmit());
    expect(patch).toHaveBeenCalledWith('sw', 2, expect.objectContaining({ name: 'Focus Timer', vendor: 'Studio' }));
  } finally {
    await act(async () => root.unmount());
    host.remove();
    localStorage.removeItem('lifemgr-view-sw');
  }
});
