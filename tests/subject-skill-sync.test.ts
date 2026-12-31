// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { fillSubjectPhotos, syncSkillSubjects, syncSubjectSkills } from '@/lib/subjectSkill';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
(Element.prototype as any).scrollIntoView = () => {};

let subs: any[] = [];
let skills: any[] = [];
// a new `list` reference on every write, like the real store's commit
const refresh = () => { store.list = (k: string) => (k === 'wsub' ? subs : k === 'sk' ? skills : []); };
const store: any = {
  S: { prof: {}, me: {} },
  list: (k: string) => (k === 'wsub' ? subs : k === 'sk' ? skills : []),
  add: vi.fn((k: string, row: any) => {
    if (k === 'wsub') subs = [...subs, row];
    if (k === 'sk') skills = [...skills, row];
    refresh();
  }),
  del() {},
  patch: vi.fn((k: string, id: any, changes: any) => {
    const apply = (rows: any[]) => rows.map((r: any) => String(r.id) === String(id) ? { ...r, ...changes } : r);
    if (k === 'wsub') subs = apply(subs);
    if (k === 'sk') skills = apply(skills);
    refresh();
  }),
  setKey: vi.fn((k: string, v: any) => {
    const next = typeof v === 'function' ? v(store.list(k)) : v;
    if (k === 'wsub') subs = next;
    if (k === 'sk') skills = next;
    refresh();
  }),
  replaceAll() {}, vault: 'off',
};
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

const set = async (el: HTMLInputElement | HTMLTextAreaElement, value: string) => {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
};

it('🛠️ a subject marked "Is it skill also?" syncs its cover photo and notes into Skills', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  subs = []; skills = [];
  const { Subjects } = await import('@/components/pages/lists');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  try {
    await act(async () => { root.render(h(Subjects)); });
    await act(async () => { (host.querySelector('button.addbtn') as HTMLButtonElement).click(); });
    const form = [...document.querySelectorAll('form')].at(-1) as HTMLFormElement;
    expect(form).toBeTruthy();
    await set(form.querySelector('input[name="name"]') as HTMLInputElement, 'Music');
    (form.querySelector('input[name="isSkill"]') as HTMLInputElement).checked = true;
    await set(form.querySelector('input[name="photo__url"]') as HTMLInputElement, 'https://example.com/music.png');
    await set(form.querySelector('textarea[name="notes"]') as HTMLTextAreaElement, 'Rhythm and theory');
    await act(async () => { form.requestSubmit(); });

    expect(subs.map((s) => s.name)).toContain('Music');
    expect(skills).toHaveLength(1);
    expect(skills[0]).toMatchObject({
      title: 'Music',
      notes: 'Rhythm and theory',
      status: 'Want to learn',
      photo: expect.objectContaining({ type: 'link', url: 'https://example.com/music.png' }),
    });
  } finally {
    await act(async () => { root.unmount(); });
    host.remove();
  }
});

it('🖼️ editing a skill subject updates the matching Skill photo, notes and name, keeping its progress', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  subs = [{ id: 1, name: 'Music', isSkill: true, photo: { id: 'old', type: 'link', url: 'https://example.com/old.png' }, notes: 'Old notes' }];
  skills = [{ id: 50, title: 'Music', photo: { id: 'old', type: 'link', url: 'https://example.com/old.png' }, notes: 'Old notes', status: 'Learning', lvl: 'Intermediate' }];
  const { Subjects } = await import('@/components/pages/lists');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  try {
    await act(async () => { root.render(h(Subjects)); });
    const row = [...host.querySelectorAll('tbody tr')].find((r) => r.textContent?.includes('Music'))!;
    const edit = [...row.querySelectorAll('button')].find((b) => b.getAttribute('title') === 'Edit' || /Edit/.test(b.getAttribute('aria-label') || '')) as HTMLButtonElement;
    expect(edit).toBeTruthy();
    await act(async () => { edit.click(); });
    const form = [...document.querySelectorAll('form')].at(-1) as HTMLFormElement;
    await set(form.querySelector('input[name="name"]') as HTMLInputElement, 'Music theory');
    await set(form.querySelector('input[name="photo__url"]') as HTMLInputElement, 'https://example.com/new.png');
    await set(form.querySelector('textarea[name="notes"]') as HTMLTextAreaElement, 'New notes');
    await act(async () => { form.requestSubmit(); });

    expect(skills).toHaveLength(1);
    expect(skills[0]).toMatchObject({
      title: 'Music theory',
      notes: 'New notes',
      status: 'Learning',
      lvl: 'Intermediate',
      photo: expect.objectContaining({ type: 'link', url: 'https://example.com/new.png' }),
    });
  } finally {
    await act(async () => { root.unmount(); });
    host.remove();
  }
});

const mathPhoto = { id: 'wsub-18-photo', name: 'mathematics.png', type: 'image/png' };

it('🖼️ opening Subjects or Skills brings an existing Mathematics subject cover photo into its Skill (no re-save needed)', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  subs = [{ id: 18, name: 'Mathematics', photo: mathPhoto, notes: 'Numbers and logic' }];
  skills = [{ id: 72, title: 'Mathematics', status: 'Learning', lvl: 'Advanced' }];
  const { Subjects, Skills } = await import('@/components/pages/lists');
  for (const Page of [Subjects, Skills]) {
    const host = document.body.appendChild(document.createElement('div'));
    const root = createRoot(host);
    try {
      await act(async () => { root.render(h(Page)); });
      expect(skills).toHaveLength(1);
      expect(skills[0]).toMatchObject({
        title: 'Mathematics',
        status: 'Learning',
        lvl: 'Advanced',
        photo: mathPhoto,
        notes: 'Numbers and logic',
      });
    } finally {
      await act(async () => { root.unmount(); });
      host.remove();
    }
  }
});

it('🛠️ a subject updates its matching Skill cover photo even when "Is it skill also?" is unticked', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  subs = [{ id: 18, name: 'Mathematics', photo: mathPhoto }];
  skills = [{ id: 72, title: 'mathematics', photo: { id: 'old', type: 'link', url: 'https://example.com/old.png' }, status: 'Have it', lvl: 'Expert' }];
  const { Subjects } = await import('@/components/pages/lists');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  try {
    await act(async () => { root.render(h(Subjects)); });
    const row = [...host.querySelectorAll('tbody tr')].find((r) => r.textContent?.includes('Mathematics'))!;
    const edit = [...row.querySelectorAll('button')].find((b) => b.getAttribute('title') === 'Edit' || /Edit/.test(b.getAttribute('aria-label') || '')) as HTMLButtonElement;
    await act(async () => { edit.click(); });
    const form = [...document.querySelectorAll('form')].at(-1) as HTMLFormElement;
    await set(form.querySelector('input[name="photo__url"]') as HTMLInputElement, 'https://example.com/calculus.png');
    await act(async () => { form.requestSubmit(); });

    expect(skills).toHaveLength(1);
    expect(skills[0]).toMatchObject({ title: 'Mathematics', status: 'Have it', lvl: 'Expert', photo: expect.objectContaining({ url: 'https://example.com/calculus.png' }) });
  } finally {
    await act(async () => { root.unmount(); });
    host.remove();
  }
});

it('🔁 sync never wipes a Skill photo from a subject without one, but does propagate an explicit photo removal', () => {
  const skillPhoto = { id: 'sk-72-photo', type: 'image/png' };
  const skills = [{ id: 72, title: 'Mathematics', photo: skillPhoto, notes: 'Skill notes' }];
  expect(syncSubjectSkills(skills, [{ id: 18, name: 'Mathematics' }])).toBe(skills);
  const cleared = syncSubjectSkills(skills, [], { after: { name: 'Mathematics' }, before: { name: 'Mathematics', photo: skillPhoto } });
  expect(cleared[0].photo).toBeNull();
  expect(cleared[0].notes).toBe('Skill notes');
  expect(fillSubjectPhotos([{ id: 18, name: 'Mathematics' }], skills)[0].photo).toEqual(skillPhoto);
  expect(syncSubjectSkills([{ id: 72, title: '🛠️ Mathematics', photo: skillPhoto }], [{ id: 18, name: 'Mathematics', photo: mathPhoto }])[0].photo).toEqual(mathPhoto);
});

it('🎓 ticking "Is it subject also?" on a new Skill adds a Subject and syncs its cover photo and notes', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  subs = []; skills = [];
  const { Skills } = await import('@/components/pages/lists');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  try {
    await act(async () => { root.render(h(Skills)); });
    await act(async () => { (host.querySelector('button.addbtn') as HTMLButtonElement).click(); });
    const form = [...document.querySelectorAll('form')].at(-1) as HTMLFormElement;
    expect(form.querySelector('input[name="isSubj"]')).toBeTruthy();
    await set(form.querySelector('input[name="title"]') as HTMLInputElement, 'Photography');
    (form.querySelector('input[name="isSubj"]') as HTMLInputElement).checked = true;
    await set(form.querySelector('input[name="photo__url"]') as HTMLInputElement, 'https://example.com/camera.png');
    await set(form.querySelector('textarea[name="notes"]') as HTMLTextAreaElement, 'Light and composition');
    await act(async () => { form.requestSubmit(); });

    expect(skills).toHaveLength(1);
    expect(skills[0]).toMatchObject({ title: 'Photography', isSubj: true });
    expect(subs).toHaveLength(1);
    expect(subs[0]).toMatchObject({
      name: 'Photography',
      isSkill: true,
      notes: 'Light and composition',
      photo: expect.objectContaining({ type: 'link', url: 'https://example.com/camera.png' }),
    });
  } finally {
    await act(async () => { root.unmount(); });
    host.remove();
  }
});

it('🎓 editing a linked Skill updates the Subject details, and unticking clears the link without deleting the Subject', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  subs = [{ id: 18, name: 'Mathematics', isSkill: true, photo: mathPhoto, notes: 'Numbers and logic' }];
  skills = [{ id: 72, title: 'Mathematics', isSubj: true, photo: mathPhoto, notes: 'Numbers and logic', status: 'Learning', lvl: 'Advanced' }];
  const { Skills } = await import('@/components/pages/lists');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  try {
    await act(async () => { root.render(h(Skills)); });
    const row = [...host.querySelectorAll('tbody tr')].find((r) => r.textContent?.includes('Mathematics'))!;
    const edit = [...row.querySelectorAll('button')].find((b) => b.getAttribute('title') === 'Edit' || /Edit/.test(b.getAttribute('aria-label') || '')) as HTMLButtonElement;
    await act(async () => { edit.click(); });
    const form = [...document.querySelectorAll('form')].at(-1) as HTMLFormElement;
    await set(form.querySelector('input[name="title"]') as HTMLInputElement, 'Applied maths');
    await set(form.querySelector('input[name="photo__url"]') as HTMLInputElement, 'https://example.com/applied.png');
    await set(form.querySelector('textarea[name="notes"]') as HTMLTextAreaElement, 'Statistics and models');
    await act(async () => { form.requestSubmit(); });

    expect(subs).toHaveLength(1);
    expect(subs[0]).toMatchObject({
      name: 'Applied maths',
      isSkill: true,
      notes: 'Statistics and models',
      photo: expect.objectContaining({ url: 'https://example.com/applied.png' }),
    });

    const row2 = [...host.querySelectorAll('tbody tr')].find((r) => r.textContent?.includes('Applied maths'))!;
    const edit2 = [...row2.querySelectorAll('button')].find((b) => b.getAttribute('title') === 'Edit' || /Edit/.test(b.getAttribute('aria-label') || '')) as HTMLButtonElement;
    await act(async () => { edit2.click(); });
    const form2 = [...document.querySelectorAll('form')].at(-1) as HTMLFormElement;
    (form2.querySelector('input[name="isSubj"]') as HTMLInputElement).checked = false;
    await act(async () => { form2.requestSubmit(); });

    expect(subs).toHaveLength(1);
    expect(subs[0]).toMatchObject({ name: 'Applied maths', isSkill: false, notes: 'Statistics and models' });
    expect(skills[0]).toMatchObject({ title: 'Applied maths', isSubj: false, status: 'Learning', lvl: 'Advanced' });
  } finally {
    await act(async () => { root.unmount(); });
    host.remove();
  }
});

it('🎓 ticking "Is it subject also?" inline in the Skills table adds a Subject right away', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.setItem('lifemgr-view-sk', 'table');
  subs = []; skills = [{ id: 72, title: 'Drawing', status: 'Learning', photo: mathPhoto, notes: 'Sketching' }];
  const { Skills } = await import('@/components/pages/lists');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  try {
    await act(async () => { root.render(h(Skills)); });
    const input = [...host.querySelectorAll('input[type="checkbox"]')].find((i) => (i.closest('label')?.textContent || '').includes('Is it subject also?')) as HTMLInputElement;
    expect(input).toBeTruthy();
    await act(async () => { input.click(); });

    expect(subs).toHaveLength(1);
    expect(subs[0]).toMatchObject({ name: 'Drawing', isSkill: true, photo: mathPhoto, notes: 'Sketching' });
    expect(skills[0]).toMatchObject({ title: 'Drawing', isSubj: true });
  } finally {
    await act(async () => { root.unmount(); });
    host.remove();
  }
});

it('🖼️ opening Skills backfills a Subject for a skill already marked "Is it subject also?"', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  subs = [{ id: 18, name: 'Music', isSkill: false }];
  skills = [{ id: 72, title: 'Music', isSubj: true, photo: mathPhoto, notes: 'Rhythm' }];
  const { Skills } = await import('@/components/pages/lists');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  try {
    await act(async () => { root.render(h(Skills)); });
    expect(subs).toHaveLength(1);
    expect(subs[0]).toMatchObject({ name: 'Music', isSkill: true, photo: mathPhoto, notes: 'Rhythm' });
  } finally {
    await act(async () => { root.unmount(); });
    host.remove();
  }
});

it('🔁 skill → subject sync keeps details when a skill has no photo and propagates an untick', () => {
  const subjectPhoto = { id: 'wsub-18-photo', type: 'image/png' };
  const subjects = [{ id: 18, name: 'Mathematics', isSkill: true, photo: subjectPhoto, notes: 'Subject notes' }];
  expect(syncSkillSubjects(subjects, [{ id: 72, title: 'Mathematics', isSubj: true }])).toBe(subjects);
  const cleared = syncSkillSubjects(subjects, [], {
    after: { title: 'Mathematics', isSubj: false },
    before: { title: 'Mathematics', isSubj: true, photo: subjectPhoto },
    create: true,
  });
  expect(cleared[0].photo).toBeNull();
  expect(cleared[0].notes).toBe('Subject notes');
  expect(cleared[0].isSkill).toBe(false);
});
