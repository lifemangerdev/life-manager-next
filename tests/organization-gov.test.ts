// @vitest-environment jsdom
import { act, createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

const store = vi.hoisted(() => {
  const organizations = [
    { id: 1, name: 'City Council', share: 'Personal', orgType: 'Government', bnature: ['Government', 'Other'] },
    { id: 2, name: 'Corner Shop', share: 'Personal', orgType: 'Company (for profit)', bnature: ['Retailer'] },
  ];
  return {
    S: { prof: {}, me: {} },
    list: (key: string) => key === 'ven' ? organizations : [],
    add: vi.fn(),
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
