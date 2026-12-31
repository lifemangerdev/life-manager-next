// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';
import { fillSubjectPhotos, syncSubjectSkills } from '@/lib/subjectSkill';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
(Element.prototype as any).scrollIntoView = () => {};

let subs: any[] = [];
let skills: any[] = [];
const store: any = {
  S: { prof: {}, me: {} },
  list: (k: string) => (k === 'wsub' ? subs : k === 'sk' ? skills : []),
  add: vi.fn((k: string, row: any) => {
    if (k === 'wsub') subs = [...subs, row];
    if (k === 'sk') skills = [...skills, row];
  }),
  del() {},
  patch: vi.fn(),
  setKey: vi.fn((k: string, v: any) => {
    const next = typeof v === 'function' ? v(store.list(k)) : v;
    if (k === 'wsub') subs = next;
    if (k === 'sk') skills = next;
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
