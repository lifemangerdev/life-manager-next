// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { sect: [{ id: 3, name: 'Sector 62' }], plc: [{ id: 1, title: 'Home' }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('⏰ to-dos and goals ask no End time (the deadline time is it); 📍 Place at offers sectors / localities', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Crud } = await import('@/components/Crud');
  const { placeTitle } = await import('@/lib/config');
  for (const k of ['todo', 'goal'] as const) {
    const el = document.createElement('div'); document.body.append(el);
    let api: any;
    await act(async () => { createRoot(el).render(h(Crud as any, { k, empty: '', editable: true, controller: (a: any) => (api = a) })); });
    await act(async () => { api.add(); });
    const form = el.querySelector('form') as HTMLFormElement;
    expect(form.elements.namedItem('from'), k).toBeTruthy();
    expect((form.elements.namedItem('to') as HTMLInputElement | null)?.type ?? 'hidden', k).toBe('hidden'); // kept as it was, not asked
    expect(form.textContent, k).not.toContain('End time');
  }
  expect(placeTitle(store.list, 'sect:3')).toBe('🏘️ Sector 62');
  const { C } = await import('@/lib/config');
  for (const k of ['todo', 'goal']) {
    const f: any = C[k].f.find((x) => x.n === 'plc');
    expect(f.refExtra(store.list).map((o: any) => o[0]), k).toContain('sect:3');
  }
});

it('offers office buildings in both Place at fields and resolves a saved selection after a rename', async () => {
  const { C, placeTitle } = await import('@/lib/config');
  const building = { id: 1, name: 'Tower B' };
  const list = (key: string) => key === 'bldg' ? [building] : store.list(key);
  for (const key of ['todo', 'goal']) {
    const field = C[key].f.find((f) => f.n === 'plc')!;
    const options = field.refExtra;
    expect(typeof options === 'function' ? options(list) : options).toContainEqual(['bldg:1', '🏢 Tower B']);
  }
  const saved = 'bldg:1';
  expect(placeTitle(list, '1')).toBe('Home');
  expect(placeTitle(list, saved)).toBe('🏢 Tower B');
  building.name = 'North Tower';
  expect(placeTitle(list, saved)).toBe('🏢 North Tower');
  for (const key of ['todo', 'goal']) {
    const field = C[key].f.find((f) => f.n === 'plc')!;
    const options = field.refExtra;
    expect(typeof options === 'function' ? options(list) : options).toContainEqual([saved, '🏢 North Tower']);
  }
});

it('clears optional deadline times without changing the deadline date or a different end time', async () => {
  const { Crud } = await import('@/components/Crud');
  const saved = vi.spyOn(store, 'patch');
  try {
    for (const [collection, dateField, timeField, end, expectedEnd] of [
      ['goal', 'by', 'byT', '18:30', ''],
      ['todo', 'due', 'dueT', '17:00', '17:00'],
    ]) {
      const el = document.createElement('div');
      document.body.append(el);
      const root = createRoot(el);
      let edit: (row: any) => void;
      try {
        await act(async () => root.render(h(Crud, { k: collection, editable: true, controller: (api) => { edit = api.edit; } })));
        await act(async () => edit({ id: 1, title: 'Goal', text: 'Task', why: 'Test deadline', [dateField]: '2026-11-28', [timeField]: '18:30', to: end }));
        const form = el.querySelector<HTMLFormElement>('[role="dialog"] form')!;
        const button = form.querySelector<HTMLButtonElement>('button[aria-label="Clear deadline time"]')!;
        await act(async () => button.click());
        expect((form.elements.namedItem(timeField) as HTMLInputElement).value).toBe('');
        expect((form.elements.namedItem(dateField) as HTMLInputElement).value).toBe('2026-11-28');
        await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
        expect(saved).toHaveBeenLastCalledWith(collection, 1, expect.objectContaining({ [timeField]: '', [dateField]: '2026-11-28', to: expectedEnd }));
      } finally {
        await act(async () => root.unmount());
        el.remove();
      }
    }
  } finally {
    saved.mockRestore();
  }
});
