// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { C, NAV } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  biz: [{ id: 7, name: 'Owala Kitchen' }],
  role: [{ id: 1, name: 'Head chef', share: 'Work', biz: ['7'], level: ['Foundation'], need: 2, does: 'Runs the kitchen', activities: ['Open the kitchen'], skills: ['inventory', 'Tandoor'], salMin: 20000, salMax: 45000 }],
  con: [{ id: 10, name: 'Raju', desig: ['Head chef'], side: 'Professional', phone: '9876543210', cc: '+91' },
    { id: 11, name: 'Asha', desig: ['Cashier'] }, { id: 12, name: 'Sam', desig: ['Head chef'], phone: '+44 7700 900123' }],
  sch: [{ id: 20, title: 'Open the kitchen' }],
  sk: [{ id: 30, title: 'Inventory' }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add: vi.fn(), del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🧑‍💼 a role has a cover photo and optional business or job, and shows in Personal mode too', () => {
  // the same roles in every mode: no 👥 Related to; which business or job is optional
  expect(C.role.f.find((f) => f.n === 'share')).toBeUndefined();
  expect(C.role.noScope).toBe(true);
  expect(C.role.f.find((f) => f.n === 'biz')).toMatchObject({ many: true, opt: true, showWhen: undefined });
  expect(C.role.sections![0][1].slice(0, 3)).toEqual(['name', 'photo', 'biz']);
  expect(C.role.f.find((f) => f.n === 'photo')).toMatchObject({ t: 'file', img: true }); // 🖼️ cover photo
  expect(C.role.f.find((f) => f.n === 'level')).toMatchObject({ l: 'Level (stage)', t: 'multi', o: ['Foundation', 'Mid', 'Large'], opt: true });
  expect(NAV.find((n) => n.k === 'lists')!.subs.find((s) => s.k === 'role')!.hideIn).toBeUndefined();
});

it('saves the selected business, activity and skill when adding a role from a business tab', async () => {
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) as any;
  const { Roles } = await import('@/components/pages/lists');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  localStorage.setItem('lifemgr-view-role', 'table');
  try {
    await act(async () => root.render(h(Roles)));
    const business = [...el.querySelectorAll('button')].find((button) => button.textContent === '🏢 Owala Kitchen')!;
    await act(async () => business.click());
    await act(async () => el.querySelector<HTMLButtonElement>('.addbtn')!.click());
    const search = document.querySelector<HTMLInputElement>('input[aria-label="Search Activities"]')!;
    const form = search.form!;
    const name = form.elements.namedItem('name') as HTMLInputElement;
    name.value = 'Opening manager';
    const group = form.elements.namedItem('roleGroup') as HTMLInputElement;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(group, 'Operations');
      group.dispatchEvent(new Event('input', { bubbles: true }));
    });
    (form.elements.namedItem('salCurrent') as HTMLInputElement).value = '30000';
    await act(async () => search.focus());
    const activity = [...form.querySelectorAll('[role="option"]')].find((option) => option.textContent === 'Open the kitchen')!;
    await act(async () => activity.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
    const skills = form.querySelector<HTMLInputElement>('[placeholder="Search your skills list"]')!;
    await act(async () => skills.focus());
    const skill = skills.closest('[data-chips="skills"]')!.querySelector('[role="option"]')!;
    expect(skill.textContent).toContain('Inventory');
    await act(async () => skill.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
    await act(async () => form.requestSubmit());
    expect(store.add).toHaveBeenCalledWith('role', expect.objectContaining({
      name: 'Opening manager',
      roleGroup: 'Operations',
      biz: ['7'],
      activities: ['Open the kitchen'],
      skills: ['sk:30'],
      salCurrent: 30000,
    }));
    await act(async () => el.querySelector<HTMLButtonElement>('[aria-label="Edit Head chef"]')!.click());
    const edit = document.querySelector<HTMLInputElement>('[placeholder="Search your skills list"]')!.form!;
    const values = new FormData(edit);
    expect(values.getAll('skills')).toEqual(['sk:30', 'Tandoor']);
    expect(values.get('salMin')).toBe('20000');
    expect(values.get('salCurrent')).toBe('');
    expect(values.get('salMax')).toBe('45000');
  } finally {
    await act(async () => root.unmount());
    el.remove();
    history.replaceState(null, '', '/');
  }
});

it('🪜 each business / job tab has level (stage) sub-tabs, and a role with two stages shows in both', async () => {
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) as any;
  localStorage.setItem('lifemgr-view-role', 'table');
  const previous = data.role;
  data.role = [
    { id: 1, name: 'Head chef', biz: ['7'], level: ['Foundation'] },
    { id: 2, name: 'Sous chef', biz: ['7'], level: ['Mid', 'Large'] },
    { id: 3, name: 'Cashier', biz: ['7'] },
    { id: 4, name: 'Other biz role', biz: ['8'], level: ['Foundation'] },
  ];
  const { Roles } = await import('@/components/pages/lists');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  const sub = () => el.querySelector<HTMLElement>('[aria-label="Roles by level (stage)"]')!;
  const subButton = (label: string) => [...sub().querySelectorAll('button')].find((b) => b.textContent === label)!;
  try {
    await act(async () => root.render(h(Roles)));
    expect(sub()).toBeNull(); // the main (all businesses) tab has no level sub-tabs
    const business = [...el.querySelectorAll('button')].find((button) => button.textContent === '🏢 Owala Kitchen')!;
    await act(async () => business.click());
    expect([...sub().querySelectorAll('button')].map((b) => b.textContent)).toEqual(['🗂️ All levels (3)', 'Foundation (1)', 'Mid (1)', 'Large (1)', '🚫 No level (1)']);
    expect(el.textContent).toContain('Head chef');
    expect(el.textContent).not.toContain('Other biz role');
    await act(async () => subButton('Mid (1)').click());
    expect(el.textContent).toContain('Sous chef');
    expect(el.textContent).not.toContain('Head chef');
    expect(el.textContent).not.toContain('Cashier');
    await act(async () => subButton('Foundation (1)').click());
    expect(el.textContent).toContain('Head chef');
    expect(el.textContent).not.toContain('Sous chef');
    await act(async () => subButton('🚫 No level (1)').click());
    expect(el.textContent).toContain('Cashier');
    expect(el.textContent).not.toContain('Head chef');
  } finally {
    await act(async () => root.unmount());
    el.remove();
    data.role = previous;
    localStorage.removeItem('lifemgr-view-role');
    history.replaceState(null, '', '/');
  }
});

it('🧑‍💼 each role opens as a page with its people (the contacts with that designation)', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-role', 'table');
  const { Roles } = await import('@/components/pages/lists');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  try {
    await act(async () => root.render(h(Roles)));
    await act(async () => el.querySelector<HTMLButtonElement>('.name-open')!.click());
    const page = el.textContent || '';
    expect(page).toContain('👥 People');
    expect(page).toContain('Raju');
    expect(page).toContain('Runs the kitchen');
    expect(page).toContain('Owala Kitchen');
    expect(page).toContain('Inventory, Tandoor');
    expect([...el.querySelectorAll('.kv button')].some((button) => button.textContent === 'Open the kitchen')).toBe(true);
    const salary = [...el.querySelectorAll('dt')].filter((label) => label.textContent?.includes('salary'));
    expect(salary.map((label) => label.textContent)).toEqual(['🔻 Minimum salary', '🎯 Ideal salary']);
    const section = el.querySelector('.fullv')!;
    expect(section.querySelector('.selbar')).toBeNull();
    await act(async () => section.querySelectorAll<HTMLInputElement>('input[aria-label="Select"]').forEach((box) => box.click()));
    const writeText = vi.fn(async (_text: string) => {});
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    await act(async () => section.querySelector<HTMLButtonElement>('[aria-label="Copy 2 contacts"]')!.click());
    expect(writeText).toHaveBeenCalledWith('#1 Name :- Raju\nContact number :- +91 9876543210\nDesignation : Head chef\n\n#2 Name :- Sam\nContact number :- +44 7700 900123\nDesignation : Head chef');
  } finally {
    Reflect.deleteProperty(navigator, 'clipboard');
    await act(async () => root.unmount());
    el.remove();
    localStorage.removeItem('lifemgr-view-role');
  }
});

it('groups separate roles under the same name and opens each role from its group', async () => {
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) as any;
  localStorage.setItem('lifemgr-view-role', 'table');
  const previous = data.role;
  data.role = [
    { id: 1, name: 'Graphic Designer', roleGroup: 'Design' },
    { id: 2, name: 'UI/UX Designer', roleGroup: 'design' },
    { id: 3, name: 'Cashier' },
  ];
  const { Roles } = await import('@/components/pages/lists');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  try {
    await act(async () => root.render(h(Roles)));
    const grouped = [...el.querySelectorAll('button')].find((button) => button.textContent?.includes('By group'))!;
    await act(async () => grouped.click());
    const groups = [...el.querySelectorAll('.role-c')];
    const design = groups.find((group) => group.querySelector('h4')?.textContent?.startsWith('Design'))!;
    expect([...design.querySelectorAll('.role-n')].map((role) => role.textContent)).toEqual(['🧑‍💼Graphic Designer', '🧑‍💼UI/UX Designer']);
    expect(groups.find((group) => group.textContent?.includes('Ungrouped'))?.textContent).toContain('Cashier');
    await act(async () => design.querySelector<HTMLButtonElement>('.role-n')!.click());
    expect(el.querySelector('.fullv .kv')?.textContent).toContain('Role groupDesign');
  } finally {
    await act(async () => root.unmount());
    el.remove();
    data.role = previous;
    localStorage.removeItem('lifemgr-view-role');
    history.replaceState(null, '', '/');
  }
});

it('opens full-page role notes, applies a template and keeps the edits on the role', async () => {
  window.matchMedia = (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as any;
  localStorage.setItem('lifemgr-view-role', 'table');
  const { Roles } = await import('@/components/pages/lists');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const role = data.role[0];
  data.roleNoteTemplates = [{ id: 4, name: 'Kitchen handbook', html: '<h3>Name</h3><p></p><h3>Opening checks</h3>' }];
  const patch = vi.spyOn(store, 'patch').mockImplementation((key, id, changes) => {
    if (key === 'role' && id === role.id) Object.assign(role, changes);
  });
  const button = (label: string) => [...host.querySelectorAll('button')].find(item => item.textContent?.includes(label))!;
  const editor = () => host.querySelector<HTMLDivElement>('[role="textbox"][aria-label="Role notes"]')!;
  try {
    await act(async () => root.render(h(Roles)));
    await act(async () => host.querySelector<HTMLButtonElement>('.name-open')!.click());
    await act(async () => button('Open notes').click());
    expect(editor().closest('.fullv')?.querySelector('h1')?.textContent).toContain('Notes · Head chef');
    expect(patch).not.toHaveBeenCalled();
    await act(async () => button('Start from template').click());
    expect(editor().textContent).toContain('Head chef');
    expect(editor().textContent).toContain('Opening checks');
    await act(async () => {
      editor().insertAdjacentHTML('beforeend', '<p>Check the ovens.</p>');
      editor().dispatchEvent(new Event('input', { bubbles: true }));
    });
    const close = editor().closest('.fullv')!.querySelector<HTMLButtonElement>('[aria-label="Close full page view"]')!;
    await act(async () => close.click());
    expect(patch).toHaveBeenCalledWith('role', role.id, expect.objectContaining({
      notesHtml: expect.stringContaining('Check the ovens.'),
      notesTemplate: '4',
    }));
    await act(async () => button('Open notes').click());
    expect(editor().textContent).toContain('Check the ovens.');
  } finally {
    await act(async () => root.unmount());
    patch.mockRestore();
    delete role.notesHtml;
    delete role.notesTemplate;
    delete role.edited;
    delete data.roleNoteTemplates;
    host.remove();
    history.replaceState(null, '', '/');
  }
});
