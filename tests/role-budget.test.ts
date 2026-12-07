// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

const { rows, store } = vi.hoisted(() => {
  const rows: Record<string, any[]> = { role: [], bud: [], wk: [{ id: 1, company: 'Kitchen' }] };
  const store = {
    S: { prof: {}, me: {} },
    list: (key: string) => rows[key] || [],
    add: (key: string, row: any) => rows[key].push(row),
    patch: (key: string, id: number, changes: any) => Object.assign(rows[key].find((row) => row.id === id), changes),
    del: (key: string, id: number) => { rows[key] = rows[key].filter((row) => row.id !== id); },
    transaction: (save: () => void) => save(),
  };
  return { rows, store };
});
vi.mock('@/lib/store', async (original) => ({ ...(await original<object>()), useStore: () => store }));
vi.mock('@/lib/scope', async (original) => ({ ...(await original<object>()), useScope: () => 'all' }));

it('creates, updates and unlinks a role budget through the role and budget forms', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) as any;
  const { Crud, setFieldValue } = await import('@/components/Crud');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  const draw = (k: string) => act(async () => root.render(h(Crud, { key: k, k, editable: true, editInName: true, empty: '' })));
  const form = () => document.querySelector<HTMLFormElement>('form')!;
  const field = (name: string) => form().elements.namedItem(name) as HTMLInputElement;
  const select = (name: string, value: string) => {
    const control = form().querySelector<HTMLSelectElement>(`select[name="${name}"]`)!;
    control.value = value;
    control.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const submit = () => act(async () => { form().dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  try {
    for (const key of ['role', 'bud']) localStorage.setItem(`lifemgr-view-${key}`, 'table');
    await draw('role');
    await act(async () => el.querySelector<HTMLButtonElement>('.addbtn')!.click());
    await act(async () => {
      field('name').value = 'Head chef';
      field('salMin').value = '20000';
      field('salCurrent').value = '30000';
      field('salMax').value = '40000';
      field('photo__url').value = 'https://example.com/chef.jpg';
      select('rec', 'Weekly');
      field('isBud').click();
      (form().querySelector('input[name="biz"][value="wk:1"]') as HTMLInputElement).click();
      (form().querySelector('input[name="days"][value="Mon"]') as HTMLInputElement).click();
    });
    await submit();
    const [role] = rows.role;
    const [budget] = rows.bud;
    expect(role).toMatchObject({ bud: String(budget.id), isBud: true });
    expect(budget).toMatchObject({
      role: String(role.id), name: 'Head chef', kind: 'Service', min: 20000, cur: 30000, ideal: 40000,
      use: 'Weekly', useDays: ['Mon'], rec: 'Monthly', lim: 30000, biz: ['wk:1'],
      photo: { url: 'https://example.com/chef.jpg' },
    });

    rows.role.push({ id: 99, name: 'Kitchen manager', biz: ['wk:1'] });
    await draw('bud');
    await act(async () => el.querySelector<HTMLButtonElement>('[aria-label="Edit Head chef"]')!.click());
    await act(async () => setFieldValue(field('name'), 'Kitchen manager'));
    await submit();
    expect(el.textContent).toContain('already exists as a role / designation');
    expect(budget.name).toBe('Head chef');
    expect(role.name).toBe('Head chef');
    await act(async () => {
      setFieldValue(field('name'), 'Kitchen lead');
      setFieldValue(field('cur'), '35000');
      select('use', 'Daily');
      field('photo__url').value = 'https://example.com/kitchen.jpg';
    });
    await submit();
    expect(budget.biz).toEqual(['wk:1']);
    expect(role).toMatchObject({
      name: 'Kitchen lead', salCurrent: 35000, rec: 'Daily', days: [],
      photo: { url: 'https://example.com/kitchen.jpg' },
    });

    await draw('role');
    await act(async () => el.querySelector<HTMLButtonElement>('[aria-label="Edit Kitchen lead"]')!.click());
    await act(async () => field('isBud').click());
    await submit();
    expect(role).toMatchObject({ bud: '', isBud: false });
    expect(rows.bud).toEqual([expect.objectContaining({ role: '', name: 'Kitchen lead', cur: 35000 })]);

    await act(async () => el.querySelector<HTMLButtonElement>('[aria-label="Edit Kitchen lead"]')!.click());
    await act(async () => field('isBud').click());
    const picker = form().querySelector<HTMLInputElement>('[aria-label="Budget item"]')!;
    await act(async () => picker.focus());
    const existing = [...form().querySelectorAll('[role="option"]')].find((option) => option.textContent === 'Kitchen lead')!;
    await act(async () => existing.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
    field('salCurrent').value = '36000';
    await submit();
    expect(role.bud).toBe(String(budget.id));
    expect(rows.bud).toEqual([expect.objectContaining({ role: String(role.id), cur: 36000, lim: 36000 })]);

    await act(async () => el.querySelector<HTMLButtonElement>('.addbtn')!.click());
    await act(async () => setFieldValue(field('name'), 'Kitchen lead'));
    await submit();
    expect(el.textContent).toContain('“Kitchen lead” already exists');
    expect(rows.role.filter((item) => item.name === 'Kitchen lead')).toHaveLength(1);
  } finally {
    await act(async () => root.unmount());
    el.remove();
    history.replaceState(null, '', '/');
  }
});
