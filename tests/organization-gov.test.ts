// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

const store = vi.hoisted(() => {
  const organizations = [
    { id: 1, name: 'City Council', share: 'Personal', orgType: 'Government', bnature: ['Government', 'Other'] },
    { id: 2, name: 'Corner Shop', share: 'Personal', orgType: 'Company (for profit)', bnature: ['Retailer'], logo: { url: 'https://example.org/corner-shop.png' } },
  ];
  return {
    S: { prof: {}, me: {} },
    list: (key: string) => ({
      ven: organizations,
      biz: [{ id: 7, name: 'Kitchen' }],
      wk: [{ id: 7, company: 'Studio' }],
      orgPurpose: [
        { id: 10, name: 'Vegetables', owner: '7', organizations: ['2'] },
        { id: 11, name: 'Custom printing', owner: 'wk:7', organizations: ['2'] },
      ],
    } as Record<string, any[]>)[key] || [],
    add: vi.fn(),
    patch: vi.fn(),
  };
});
vi.mock('@/lib/store', async (original) => ({ ...(await original<object>()), useStore: () => store }));

it('shows government organizations in Gov and preselects Government when adding one', async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) as any;
  const { Organization } = await import('@/components/pages/lists');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  const click = async (label: string) => {
    const button = [...el.querySelectorAll('button')].find((item) => item.textContent?.includes(label));
    expect(button).toBeDefined();
    await act(async () => button!.click());
  };
  try {
    await act(async () => root.render(h(Organization)));
    await click('🏛️ Gov');
    expect(el.textContent).toContain('City Council');
    expect(el.textContent).not.toContain('Corner Shop');
    await click('Add government organization');
    const form = document.querySelector<HTMLFormElement>('form:has([name="name"])')!;
    expect(form.querySelector('[data-f="name"] .field-label')?.textContent).toMatch(/^Name/);
    expect(form.querySelector('[data-f="orgType"]')).toBeTruthy();
    expect(form.querySelector('input[name="name"]')?.hasAttribute('required')).toBe(true);
    const data = new FormData(form);
    expect(data.get('orgType') ?? data.get('bnature')).toBe('Government');
    form.querySelector<HTMLInputElement>('input[name="name"]')!.value = 'Public Library';
    await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
    expect(store.add).toHaveBeenCalledWith('ven', expect.objectContaining({ name: 'Public Library' }));
    const record = store.add.mock.calls[0][1];
    expect(record.orgType ?? record.bnature?.[0]).toBe('Government');
  } finally {
    await act(async () => root.unmount());
    el.remove();
    history.replaceState(null, '', '/');
  }
});

it('asks for the organization type before opening the add form on All', async () => {
  const { Organization } = await import('@/components/pages/lists');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  const click = async (where: ParentNode, label: string) => {
    const button = [...where.querySelectorAll('button')].find((item) => item.textContent?.trim() === label);
    expect(button).toBeDefined();
    await act(async () => button!.click());
  };
  try {
    await act(async () => root.render(h(Organization)));
    await click(el, '🗂️ All');
    for (const [label, type] of [
      ['Business / For profit', 'Company (for profit)'],
      ['Gov', 'Government'],
      ['NGO', 'NGO'],
      ['Other', 'Other'],
    ]) {
      await click(el, '＋ Add organization in');
      expect(document.querySelector('[role="dialog"] h3')?.textContent).toBe('Which type of organization?');
      await click(document.querySelector('[role="dialog"]')!, label);
      const form = document.querySelector<HTMLFormElement>('form:has([name="orgType"])')!;
      expect(new FormData(form).get('orgType')).toBe(type);
      const typeField = form.querySelector<HTMLSelectElement>('select[name="orgType"]')!;
      expect(typeField.required).toBe(true);
      typeField.value = '';
      expect(typeField.validity.valueMissing).toBe(true);
      typeField.value = type;
      if (type === 'Government') expect(form.querySelector('[data-f="name"] .field-label')?.textContent).toMatch(/^Name/);
      await click(document, 'Cancel');
      const confirmation = document.querySelector('[role="alertdialog"]');
      if (confirmation) await click(confirmation, 'Exit');
    }
  } finally {
    await act(async () => root.unmount());
    el.remove();
    history.replaceState(null, '', '/');
  }
});


it('saves a Work government organization without asking for a business and keeps saved links on edit', async () => {
  const { Crud } = await import('@/components/Crud');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  let api: { add: (defaults: Record<string, string>) => void; edit: (row: any) => void } | undefined;
  const currentForm = () => el.querySelector<HTMLFormElement>('[role="dialog"] form')!;
  const submit = async () => act(async () => {
    currentForm().dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  try {
    await act(async () => root.render(h(Crud, { k: 'ven', editable: true, controller: (value) => { api = value; } })));
    await act(async () => api!.add({ orgType: 'Government', share: 'Work', name: 'State Agency' }));
    expect(currentForm().querySelector<HTMLElement>('[data-f="share"]')?.hidden).toBe(true);
    expect(currentForm().querySelector<HTMLElement>('[data-f="biz"]')?.hidden).toBe(true);
    await submit();
    expect(store.add).toHaveBeenLastCalledWith('ven', expect.objectContaining({
      name: 'State Agency', share: 'Work', orgType: 'Government', biz: [],
    }));

    const existing = { id: 9, name: 'City Agency', share: 'Work', orgType: 'Government', biz: ['7', 'wk:42'] };
    await act(async () => api!.edit(existing));
    expect(currentForm().querySelector<HTMLElement>('[data-f="share"]')?.hidden).toBe(true);
    expect(currentForm().querySelector<HTMLElement>('[data-f="biz"]')?.hidden).toBe(true);
    await submit();
    expect(store.patch).toHaveBeenLastCalledWith('ven', 9, expect.objectContaining({ share: 'Work', biz: ['7', 'wk:42'] }));
  } finally {
    await act(async () => root.unmount());
    el.remove();
  }
});

it('suggests a website favicon for a new vendor and preserves a logo chosen in the form', async () => {
  const { Crud, setFieldValue } = await import('@/components/Crud');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  let open: (defaults: Record<string, string>) => void;
  const input = (name: string) => el.querySelector<HTMLInputElement>(`[role="dialog"] form input[name="${name}"]`)!;
  try {
    await act(async () => root.render(h(Crud, { k: 'ven', editable: true, controller: (api) => { open = api.add; } })));
    for (const manualLogo of ['', 'https://example.org/logo.png']) {
      await act(async () => open({ name: 'Example Store' }));
      const website = input('web');
      const logo = input('logo__url');
      await act(async () => {
        setFieldValue(website, 'https://shop.example.com/products?ref=private');
        website.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
      });
      expect(logo.value).toBe('https://icons.duckduckgo.com/ip3/shop.example.com.ico');
      expect(el.querySelector('.fprev')?.getAttribute('src')).toBe(logo.value);
      if (manualLogo) await act(async () => setFieldValue(logo, manualLogo));
      await act(async () => {
        setFieldValue(website, 'https://new.example.com');
        website.form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      });
      expect(store.add).toHaveBeenLastCalledWith('ven', expect.objectContaining({
        web: 'https://new.example.com',
        logo: expect.objectContaining({ url: manualLogo || 'https://icons.duckduckgo.com/ip3/new.example.com.ico' }),
      }));
    }
  } finally {
    await act(async () => root.unmount());
    el.remove();
    history.replaceState(null, '', '/');
  }
});

it('groups linked organizations by purpose separately for businesses and jobs', async () => {
  const { Organization } = await import('@/components/pages/lists');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  const click = async (label: string) => {
    const button = Array.from(el.querySelectorAll('button')).find((item) => item.textContent?.includes(label));
    await act(async () => button!.click());
  };
  try {
    await act(async () => root.render(h(Organization)));
    await click('🎯 For');
    expect(el.textContent).toContain('Vegetables');
    expect(el.textContent).toContain('Corner Shop');
    expect(el.textContent).not.toContain('Custom printing');
    await click('Gallery');
    const organization = el.querySelector('.ccard ul[aria-label="Organizations"] li');
    expect(organization?.textContent).toBe('Corner Shop');
    expect(organization?.querySelector('img')?.getAttribute('src')).toBe('https://example.org/corner-shop.png');
    await click('Table');
    await click('Studio');
    expect(el.textContent).toContain('Custom printing');
    expect(el.textContent).not.toContain('Vegetables');
    await click('Add purpose');
    const form = document.querySelector<HTMLFormElement>('form:has([name="owner"])')!;
    form.querySelector<HTMLInputElement>('[name="name"]')!.value = 'Packaging';
    await act(async () => form.querySelector<HTMLInputElement>('[aria-label="Search Organizations"]')!.focus());
    const shop = Array.from(form.querySelectorAll('[role="option"]')).find((option) => option.textContent === 'Corner Shop')!;
    await act(async () => shop.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })));
    await act(async () => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(store.add).toHaveBeenLastCalledWith('orgPurpose', expect.objectContaining({
      name: 'Packaging', owner: 'wk:7', organizations: ['2'],
    }));
    await click('📄');
    const page = el.querySelector('[aria-label="Full page view"]')!;
    expect(page.querySelector('h1')?.textContent).toBe('Custom printing');
    expect(page.textContent).toContain('Studio');
    expect(page.textContent).toContain('Corner Shop');
    expect(page.textContent).not.toContain('City Council');
  } finally {
    await act(async () => root.unmount());
    el.remove();
    history.replaceState(null, '', '/');
  }
});
