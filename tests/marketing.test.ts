// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, it, vi } from 'vitest';
import { C, NAV } from '@/lib/config';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const photos = [
  { id: 1, date: '2026-11-01', album: 'Social media', caption: 'Diwali offer', share: 'Work', pstatus: 'Scheduled', th: 'data:,' },
  { id: 2, date: '2026-11-02', album: 'Social media', caption: 'New menu', share: 'Work', th: 'data:,' },
  { id: 3, date: '2026-11-03', album: 'Family', caption: 'Trip', th: 'data:,' },
];
const roots: ReturnType<typeof createRoot>[] = [];
afterEach(async () => {
  await act(async () => {
    for (const root of roots.splice(0)) root.unmount();
  });
  document.body.replaceChildren();
});

const data: Record<string, any[]> = { camp: [{ id: 1, name: 'Diwali week', cstatus: 'Running', budget: 10000, spent: 4000, leads: 40, sales: 8, side: 'Professional' }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store, usePhotos: () => ({ photos, reload: async () => {} }), useFullSrc: () => '', photoDB: { put: async () => {}, remove: async () => {} } }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'work' }));

it('📣 Marketing is a Work-mode page right after Work', () => {
  const i = NAV.findIndex((n) => n.k === 'work');
  expect(NAV[i + 1]).toMatchObject({ k: 'mkt', t: 'Marketing', scope: 'work' });
  expect(C.camp.f.map((f) => f.n)).toEqual(expect.arrayContaining(['name', 'biz', 'cstatus', 'chan', 'budget', 'spent', 'leads', 'sales']));
});

it('📣 social media content: only that album, by post status; 🎯 campaigns with cost per lead and sale', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Marketing } = await import('@/components/pages/marketing');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  roots.push(root);
  await act(async () => root.render(h(Marketing)));
  const social = [...el.querySelectorAll('button')].find(button => button.textContent === '📣 Social media')!;
  await act(async () => social.click());
  const caps = [...el.querySelectorAll('button.th span')].map((x) => x.textContent);
  expect(caps.sort()).toEqual(['Diwali offer', 'New menu']);
  const sts = [...el.querySelectorAll('[aria-label="Post status"] [role="tab"]')].map((t) => t.textContent);
  expect(sts).toEqual(['All (2)', '💡 Idea (1)', '✅ Ready (0)', '📅 Scheduled (1)', '🚀 Posted (0)']);
  const camp = [...el.querySelectorAll('button')].find((b) => /Campaigns/.test(b.textContent || '')) as HTMLButtonElement;
  await act(async () => { camp.click(); });
  expect(el.textContent).toContain('Diwali week');
  expect(el.textContent).toContain('₹100 a lead');
});

it('📡 Channels, 🧭 Touchpoints (by journey stage) and 👥 Customer Persona are Marketing tabs', async () => {
  for (const k of ['mchan', 'touch', 'aud']) expect(C[k].f.find((f) => f.n === 'side'), k).toMatchObject({ hide: true });
  expect(C.touch.f.find((f) => f.n === 'stage')!.o).toEqual(['Awareness', 'Consideration', 'Purchase', 'Experience / delivery', 'Retention', 'Advocacy']);
  data.touch = [{ id: 1, name: 'Shop signboard', stage: 'Awareness', side: 'Professional' }];
  const { Marketing } = await import('@/components/pages/marketing');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  roots.push(root);
  await act(async () => root.render(h(Marketing)));
  const tabs = [...el.querySelectorAll('button')].map((b) => b.textContent);
  for (const t of ['🎯 Campaigns', '📡 Channels', '🧭 Touchpoints', '👥 Customer Persona']) expect(tabs).toContain(t);
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => b.textContent === '🧭 Touchpoints') as HTMLButtonElement).click(); });
  expect(el.textContent).toContain('Shop signboard');
});

it('📚 Marketing › Words: words about marketing from the word list, whatever their side', async () => {
  data.word = [{ id: 1, word: 'Funnel', subj: ['Marketing'] }, { id: 2, word: 'Brand equity', tags: ['branding'] }, { id: 3, word: 'Photosynthesis', subj: ['Biology'] }, { id: 4, word: 'Content marketing' }];
  const { Marketing } = await import('@/components/pages/marketing');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  roots.push(root);
  await act(async () => root.render(h(Marketing)));
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => b.textContent === '📚 Words') as HTMLButtonElement).click(); });
  expect(el.textContent).toContain('Funnel');
  expect(el.textContent).toContain('Brand equity');
  expect(el.textContent).toContain('Content marketing');
  expect(el.textContent).not.toContain('Photosynthesis');
});

it('shows logo tabs and scopes campaigns and their add form to the selected business or job', async () => {
  localStorage.removeItem('lifemgr-marketing-owner');
  history.replaceState(null, '', '/');
  const { Marketing } = await import('@/components/pages/marketing');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const campaigns = data.camp;
  data.biz = [{ id: 2, name: 'Studio', logo: { url: 'https://example.com/studio.png' } }];
  data.wk = [{ id: 4, company: 'Acme', role: 'Designer', end: '2020-01-01' }];
  data.camp = [
    { id: 1, name: 'Studio launch', biz: '2', side: 'Professional' },
    { id: 2, name: 'Acme launch', biz: 'wk:4', side: 'Professional' },
  ];
  try {
    await act(async () => root.render(h(Marketing)));
    const tabs = host.querySelector('[role="tablist"][aria-label="Business or job"]')!;
    const ownerTab = (name: string) => [...tabs.querySelectorAll<HTMLButtonElement>('[role="tab"]')]
      .find(tab => tab.textContent?.includes(name))!;
    expect(ownerTab('All businesses').getAttribute('aria-selected')).toBe('true');
    const studio = ownerTab('Studio');
    expect(studio.querySelector('img')?.getAttribute('src')).toBe('https://example.com/studio.png');
    await act(async () => studio.click());
    const campaignTab = [...host.querySelectorAll<HTMLButtonElement>('.sub button')].find(button => button.textContent?.includes('Campaigns'))!;
    await act(async () => campaignTab.click());
    expect(host.textContent).toContain('Studio launch');
    expect(host.textContent).not.toContain('Acme launch');

    const add = [...host.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent?.includes('Add campaign'))!;
    await act(async () => add.click());
    const form = host.querySelector<HTMLFormElement>('[role="dialog"] form')!;
    expect(new FormData(form).get('biz')).toBe('2');
    await act(async () => studio.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })));
    expect(ownerTab('Acme').getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(ownerTab('Acme'));
    expect(host.textContent).toContain('Acme launch');
    expect(host.textContent).not.toContain('Studio launch');
    expect(localStorage.getItem('lifemgr-marketing-owner')).toBe(JSON.stringify('wk:4'));

    await act(async () => ownerTab('All businesses').click());
    expect(host.textContent).toContain('Studio launch');
    expect(host.textContent).toContain('Acme launch');
  } finally {
    await act(async () => root.unmount());
    host.remove();
    data.camp = campaigns;
    delete data.biz;
    delete data.wk;
    localStorage.removeItem('lifemgr-marketing-owner');
    history.replaceState(null, '', '/');
  }
});

it('links the Touchpoint Channel field to saved channels, software or organizations', async () => {
  const { Marketing } = await import('@/components/pages/marketing');
  history.replaceState(null, '', '/');
  data.mchan = [{ id: 12, name: 'Print campaign' }];
  data.sw = [{ id: 12, name: 'Canva' }];
  data.ven = [{ id: 12, name: 'Local Press' }];
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  try {
    await act(async () => root.render(h(Marketing)));
    const button = (label: string) => [...host.querySelectorAll<HTMLButtonElement>('button')]
      .find(item => item.textContent?.includes(label))!;
    await act(async () => button('Touchpoints').click());
    await act(async () => button('Add touchpoint').click());
    const form = host.querySelector<HTMLFormElement>('[role="dialog"] form')!;
    const channel = form.querySelector<HTMLInputElement>('[role="combobox"][aria-label="Channel"]')!;
    for (const [name, value] of [['Canva', 'sw:12'], ['Local Press', 'ven:12'], ['Print campaign', '12']]) {
      await act(async () => { channel.blur(); channel.focus(); });
      const option = [...form.querySelectorAll('[role="option"]')].find(item => item.textContent?.includes(name))!;
      await act(async () => option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
      expect(new FormData(form).get('chan')).toBe(value);
    }
  } finally {
    await act(async () => root.unmount());
    host.remove();
    delete data.mchan;
    delete data.sw;
    delete data.ven;
    history.replaceState(null, '', '/');
  }
});

it('keeps keywords and search queries with their selected business or job', async () => {
  const { Marketing } = await import('@/components/pages/marketing');
  history.replaceState(null, '', '/');
  data.biz = [{ id: 2, name: 'Studio' }];
  data.wk = [{ id: 4, company: 'Acme' }];
  data.marketingKeyword = [
    { id: 1, name: 'Product photography', kind: 'Keyword', side: 'Professional', biz: '2' },
    { id: 2, name: 'How to hire a designer', kind: 'Search query', side: 'Professional', biz: 'wk:4' },
  ];
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const add = vi.spyOn(store, 'add');
  try {
    await act(async () => root.render(h(Marketing)));
    const button = (label: string) => [...host.querySelectorAll('button')].find(item => item.textContent?.includes(label))!;
    await act(async () => button('Keywords, Search Query').click());
    expect(host.textContent).toContain('Product photography');
    expect(host.textContent).toContain('How to hire a designer');
    await act(async () => button('Studio').click());
    expect(host.textContent).toContain('Product photography');
    expect(host.textContent).not.toContain('How to hire a designer');
    await act(async () => button('Acme').click());
    expect(host.textContent).not.toContain('Product photography');
    expect(host.textContent).toContain('How to hire a designer');
    await act(async () => button('Add keyword or search query').click());
    const form = host.querySelector<HTMLFormElement>('[role="dialog"] form')!;
    expect(new FormData(form).get('biz')).toBe('wk:4');
    const kind = form.elements.namedItem('kind') as HTMLSelectElement;
    kind.value = 'Search query';
    (form.elements.namedItem('name') as HTMLInputElement).value = 'Best design tools';
    await act(async () => form.requestSubmit());
    expect(add).toHaveBeenCalledWith('marketingKeyword', expect.objectContaining({
      biz: 'wk:4', name: 'Best design tools', kind: 'Search query',
    }));
  } finally {
    await act(async () => root.unmount());
    add.mockRestore();
    host.remove();
    delete data.biz;
    delete data.wk;
    delete data.marketingKeyword;
    localStorage.removeItem('lifemgr-marketing-owner');
    history.replaceState(null, '', '/');
  }
});

it('suggests and links organizations, software and budget items in the required Channel name field', async () => {
  const { Marketing } = await import('@/components/pages/marketing');
  const { setFieldValue } = await import('@/components/Crud');
  history.replaceState(null, '', '/');
  data.sw = [{ id: 8, name: 'Canva' }];
  data.ven = [{ id: 8, name: 'Local Press' }];
  data.bud = [{ id: 8, name: 'Flyer printing' }, { id: 9, name: 'Flyer archive', arch: true }];
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const add = vi.spyOn(store, 'add');
  try {
    await act(async () => root.render(h(Marketing)));
    const button = (label: string) => [...host.querySelectorAll('button')].find(item => item.textContent?.includes(label))!;
    await act(async () => button('📡 Channels').click());
    await act(async () => button('Add channel').click());
    const form = host.querySelector<HTMLFormElement>('[role="dialog"] form')!;
    const channel = form.querySelector<HTMLInputElement>('input[name="name"][role="combobox"]')!;
    expect(channel.required).toBe(true);
    const pick = async (name: string) => {
      await act(async () => { setFieldValue(channel, ''); channel.blur(); channel.focus(); });
      const option = [...form.querySelectorAll('[role="option"]')].find(item => item.textContent?.includes(name))!;
      await act(async () => option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
      return new FormData(form);
    };
    expect((await pick('Canva')).get('channelSource')).toBe('sw:8');
    await act(async () => setFieldValue(channel, 'Flyers'));
    expect(new FormData(form).get('channelSource')).toBe('');
    expect((await pick('Local Press')).get('channelSource')).toBe('ven:8');
    await act(async () => { setFieldValue(channel, 'Flyer'); channel.blur(); channel.focus(); });
    const suggestions = [...form.querySelectorAll('[role="option"]')];
    expect(suggestions.some(item => item.textContent?.includes('Flyer archive'))).toBe(false);
    const budget = suggestions.find(item => item.textContent?.includes('Flyer printing'))!;
    expect(budget.textContent).toContain('Budget item');
    await act(async () => budget.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
    await act(async () => form.requestSubmit());
    expect(add).toHaveBeenCalledWith('mchan', expect.objectContaining({ name: 'Flyer printing', channelSource: 'bud:8' }));
  } finally {
    await act(async () => root.unmount());
    add.mockRestore();
    host.remove();
    delete data.sw;
    delete data.ven;
    delete data.bud;
    history.replaceState(null, '', '/');
  }
});

it('keeps an existing channel type selected and saves additional types', async () => {
  const { Marketing } = await import('@/components/pages/marketing');
  history.replaceState(null, '', '/');
  data.mchan = [{ id: 12, name: 'Local paper', ctype: 'Paid', side: 'Professional' }];
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const patch = vi.spyOn(store, 'patch');
  try {
    await act(async () => root.render(h(Marketing)));
    const channels = [...host.querySelectorAll('button')].find(button => button.textContent === '📡 Channels')!;
    await act(async () => channels.click());
    const edit = host.querySelector<HTMLButtonElement>('[aria-label="Edit Local paper"]')
      || [...host.querySelectorAll('button')].find(button => button.textContent?.includes('Local paper'))!;
    await act(async () => edit.click());
    const form = host.querySelector<HTMLFormElement>('[role="dialog"] form')!;
    expect(new FormData(form).getAll('ctype')).toEqual(['Paid']);
    const offline = form.querySelector<HTMLInputElement>('input[name="ctype"][value="Offline"]')!;
    await act(async () => offline.click());
    await act(async () => form.requestSubmit());
    expect(patch).toHaveBeenCalledWith('mchan', 12, expect.objectContaining({ ctype: ['Paid', 'Offline'] }));
  } finally {
    await act(async () => root.unmount());
    patch.mockRestore();
    host.remove();
    delete data.mchan;
    history.replaceState(null, '', '/');
  }
});

it.each([
  ['mchan', '📡 Channels', 'channelSource', 'Add channel'],
  ['marketingTool', '🛠️ Tools', 'toolSource', 'Add tool'],
])('shows linked covers in %s and preserves custom covers', async (key, tab, link, addLabel) => {
  const { Marketing } = await import('@/components/pages/marketing');
  history.replaceState(null, '', '/');
  localStorage.setItem(`lifemgr-view-${key}`, 'table');
  data.sw = [{ id: 8, name: 'Canva', photo: { url: 'https://example.com/canva.png' } }];
  data.ven = [{ id: 8, name: 'Local Press', logo: { url: 'https://example.com/press.png' } }];
  data[key] = [
    { id: 1, name: 'Design', ...(key === 'mchan' ? { sw: '8' } : { toolSource: 'sw:8' }), side: 'Professional' },
    { id: 2, name: 'Press', [link]: 'ven:8', side: 'Professional' },
    { id: 3, name: 'Custom', [link]: 'ven:8', photo: { url: 'https://example.com/custom.png' }, side: 'Professional' },
  ];
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  try {
    await act(async () => root.render(h(Marketing)));
    const button = (label: string) => [...host.querySelectorAll('button')].find(item => item.textContent?.includes(label))!;
    await act(async () => button(tab).click());
    const cover = (name: string) => [...host.querySelectorAll('tbody tr')]
      .find(row => row.querySelector(`[aria-label="Edit ${name}"]`))?.querySelector('img.tpic')?.getAttribute('src');
    expect(cover('Design')).toBe('https://example.com/canva.png');
    expect(cover('Press')).toBe('https://example.com/press.png');
    expect(cover('Custom')).toBe('https://example.com/custom.png');
    data.ven[0].logo = { url: 'https://example.com/press-new.png' };
    await act(async () => root.render(h(Marketing)));
    expect(cover('Press')).toBe('https://example.com/press-new.png');
    expect(cover('Custom')).toBe('https://example.com/custom.png');

    await act(async () => host.querySelector<HTMLButtonElement>('[aria-label="Edit Design"]')!.click());
    const edit = host.querySelector<HTMLFormElement>('[role="dialog"] form')!;
    expect(new FormData(edit).get(link)).toBe('sw:8');
    expect(edit.querySelector('img[alt="Linked cover image"]')?.getAttribute('src')).toBe('https://example.com/canva.png');
    expect(edit.elements.namedItem('sw')).toBeNull();
    await act(async () => edit.requestSubmit());

    await act(async () => button(addLabel).click());
    const form = host.querySelector<HTMLFormElement>('[role="dialog"] form')!;
    expect(form.querySelector('input[type="file"][name="photo"]')).toBeTruthy();
    const input = form.querySelector<HTMLInputElement>('input[name="name"]')!;
    await act(async () => input.focus());
    const options = [...form.querySelectorAll('[role="option"]')];
    const option = options.find(item => item.textContent?.includes('Local Press'))!;
    const software = options.find(item => item.textContent?.includes('Canva'))!;
    expect(option.querySelector('img')?.getAttribute('src')).toBe('https://example.com/press-new.png');
    expect(software.querySelector('img')?.getAttribute('src')).toBe('https://example.com/canva.png');
    await act(async () => option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
    expect(form.querySelector('img[alt="Linked cover image"]')?.getAttribute('src')).toBe('https://example.com/press-new.png');
    expect(new FormData(form).get('photo__url')).toBe('');
  } finally {
    await act(async () => root.unmount());
    host.remove();
    delete data.sw;
    delete data.ven;
    delete data[key];
    localStorage.removeItem(`lifemgr-view-${key}`);
    history.replaceState(null, '', '/');
  }
});

it('shows Marketing Tools for the selected business and defaults new tools to it', async () => {
  const { Marketing } = await import('@/components/pages/marketing');
  const { setFieldValue } = await import('@/components/Crud');
  history.replaceState(null, '', '/');
  data.biz = [{ id: 2, name: 'Studio' }, { id: 3, name: 'Bakery' }];
  data.marketingTool = [
    { id: 1, name: 'Design board', biz: '2', side: 'Professional' },
    { id: 2, name: 'Email planner', biz: '3', side: 'Professional' },
  ];
  data.ven = [{ id: 8, name: 'Marketing provider' }];
  data.sw = [{ id: 8, name: 'Marketing platform' }];
  data.bud = [{ id: 8, name: 'Marketing subscription' }];
  const add = vi.spyOn(store, 'add');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  try {
    await act(async () => root.render(h(Marketing)));
    const button = (label: string) => [...host.querySelectorAll('button')].find(item => item.textContent?.includes(label))!;
    await act(async () => button('🛠️ Tools').click());
    expect(host.textContent).toContain('Design board');
    expect(host.textContent).toContain('Email planner');
    await act(async () => button('Studio').click());
    expect(host.textContent).toContain('Design board');
    expect(host.textContent).not.toContain('Email planner');
    await act(async () => button('Add tool').click());
    const form = host.querySelector<HTMLFormElement>('[role="dialog"] form')!;
    expect(new FormData(form).get('biz')).toBe('2');
    expect(form.elements.namedItem('url')).toBeTruthy();
    const tool = form.querySelector<HTMLInputElement>('input[name="name"][role="combobox"]')!;
    expect(tool.required).toBe(true);
    for (const [name, source] of [['Marketing provider', 'ven:8'], ['Marketing platform', 'sw:8'], ['Marketing subscription', 'bud:8']]) {
      await act(async () => { setFieldValue(tool, 'Marketing'); tool.blur(); tool.focus(); });
      const option = [...form.querySelectorAll('[role="option"]')].find(item => item.textContent?.includes(name))!;
      await act(async () => option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
      expect(new FormData(form).get('toolSource')).toBe(source);
    }
    await act(async () => form.requestSubmit());
    expect(add).toHaveBeenCalledWith('marketingTool', expect.objectContaining({
      name: 'Marketing subscription', biz: '2', toolSource: 'bud:8',
    }));
  } finally {
    await act(async () => root.unmount());
    host.remove();
    delete data.biz;
    delete data.marketingTool;
    delete data.ven;
    delete data.sw;
    delete data.bud;
    add.mockRestore();
    localStorage.removeItem('lifemgr-marketing-owner');
    history.replaceState(null, '', '/');
  }
});

it('opens Marketing Overview with totals for the selected business and links to its lists', async () => {
  const { Marketing } = await import('@/components/pages/marketing');
  history.replaceState(null, '', '/');
  data.biz = [{ id: 2, name: 'Studio' }, { id: 3, name: 'Bakery' }];
  data.marketingTool = [
    { id: 1, name: 'Design board', biz: '2', side: 'Professional' },
    { id: 2, name: 'Email planner', biz: '3', side: 'Professional' },
    { id: 3, name: 'Archived tool', biz: '2', side: 'Professional', arch: true },
  ];
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  try {
    await act(async () => root.render(h(Marketing)));
    const tools = () => [...host.querySelectorAll<HTMLButtonElement>('[aria-label="Marketing totals"] button')]
      .find(button => button.textContent?.includes('Tools'))!;
    expect(tools().querySelector('b')?.textContent).toBe('2');
    const studio = [...host.querySelectorAll<HTMLButtonElement>('[aria-label="Business or job"] button')]
      .find(button => button.textContent?.includes('Studio'))!;
    await act(async () => studio.click());
    expect(tools().querySelector('b')?.textContent).toBe('1');
    await act(async () => tools().click());
    expect(host.textContent).toContain('Design board');
    expect(host.textContent).not.toContain('Email planner');
  } finally {
    await act(async () => root.unmount());
    host.remove();
    delete data.biz;
    delete data.marketingTool;
    localStorage.removeItem('lifemgr-marketing-owner');
    history.replaceState(null, '', '/');
  }
});

it('filters Channels by mode and defaults new channels to the active mode', async () => {
  const { Marketing } = await import('@/components/pages/marketing');
  history.replaceState(null, '', '/');
  data.mchan = [
    { id: 1, name: 'Newsletter', mode: '🌐 Online', side: 'Professional' },
    { id: 2, name: 'Street poster', mode: '🏪 Offline', side: 'Professional' },
    { id: 3, name: 'Undecided', side: 'Professional' },
  ];
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const click = async (label: string) => act(async () => {
    [...host.querySelectorAll('button')].find(b => b.textContent?.trim() === label)!.click();
  });
  try {
    await act(async () => root.render(h(Marketing)));
    await click('📡 Channels');
    expect(host.textContent).toContain('Undecided');
    await click('🌐 Online');
    expect(host.textContent).toContain('Newsletter');
    expect(host.textContent).not.toContain('Street poster');
    expect(host.textContent).not.toContain('Undecided');
    await click('All');
    expect(host.textContent).toContain('Undecided');
    await click('🏪 Offline');
    expect(host.textContent).toContain('Street poster');
    expect(host.textContent).not.toContain('Newsletter');
    await act(async () => [...host.querySelectorAll('button')].find(b => b.textContent?.includes('Add channel'))!.click());
    expect(new FormData(host.querySelector<HTMLFormElement>('[role="dialog"] form')!).get('mode')).toBe('🏪 Offline');
  } finally {
    await act(async () => root.unmount());
    delete data.mchan;
    history.replaceState(null, '', '/');
  }
});

it('links existing words to Strategy and displays the shared records in all three views', async () => {
  const { Marketing } = await import('@/components/pages/marketing');
  history.replaceState(null, '', '/');
  const previous = data.word;
  data.word = [
    { id: 1, word: 'Positioning', subj: ['Strategy'] },
    { id: 2, word: 'Referral loop', subj: 'Marketing Strategy' },
    { id: 3, word: 'Audience research', subj: ['Research'] },
  ];
  const patch = vi.spyOn(store, 'patch');
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  try {
    await act(async () => root.render(h(Marketing)));
    await act(async () => [...host.querySelectorAll('button')].find(b => b.textContent === '♟️ Strategy')!.click());
    for (const view of ['Gallery', 'Table', 'List']) {
      const button = [...host.querySelectorAll<HTMLButtonElement>('[aria-label="View"] button')].find(b => b.textContent?.includes(view))!;
      await act(async () => button.click());
      expect(button.getAttribute('aria-pressed')).toBe('true');
      expect(host.textContent).toContain('Positioning');
      expect(host.textContent).toContain('Referral loop');
      expect(host.textContent).not.toContain('Audience research');
    }
    await act(async () => host.querySelector<HTMLInputElement>('[aria-label="Link an existing word"]')!.focus());
    const option = [...host.querySelectorAll('[role="option"]')].find(item => item.textContent?.includes('Audience research'))!;
    await act(async () => option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })));
    expect(patch).toHaveBeenCalledWith('word', 3, expect.objectContaining({ subj: ['Research', 'Marketing Strategy'] }));
    await act(async () => [...host.querySelectorAll('button')].find(b => b.textContent?.includes('Add strategy'))!.click());
    expect(host.querySelector('[role="dialog"]')?.textContent).toContain('Marketing Strategy');
  } finally {
    await act(async () => root.unmount());
    patch.mockRestore();
    data.word = previous;
    localStorage.removeItem('lifemgr-view-word');
    history.replaceState(null, '', '/');
  }
});
