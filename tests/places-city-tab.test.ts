// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = {
  plc: [{ id: 1, title: 'Home', city: 'Delhi' }, { id: 2, title: 'Office', city: 'Gurugram' }, { id: 3, title: 'Farmhouse' }],
  bldg: [{ id: 4, name: 'Tower B', city: 'Gurugram' }],
  hotel: [{ id: 5, name: 'Oberoi', city: 'Delhi' }],
};
const patch = vi.fn((k: string, id: any, ch: any) => { const r = (data[k] || []).find((x) => x.id === id); if (r) Object.assign(r, ch); });
const store: any = {
  S: { prof: {} }, list: (k: string) => data[k] || [],
  add: (k: string, r: any) => { (data[k] ||= []).push(r); return r; },
  del() {}, patch, setKey(k: string, v: any) { store.S[k] = v; }, replaceAll() {}, vault: 'off',
};
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/geo', async (o) => ({ ...(await o<any>()), regionOfPlace: async () => null }));
vi.mock('@/lib/autoimage', () => ({ findImage: async () => null }));

it('🏙️ City tab has Table / Gallery / List / By city / By direction / Map views and can add a city', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  localStorage.removeItem('lifemgr-places-view');
  localStorage.removeItem('lifemgr-view-city');
  const { Places } = await import('@/components/pages/lists');
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  const views = () => [...el.querySelectorAll('[aria-label="View"] button')];
  const view = (name: string) => views().find((b) => (b.textContent || '').includes(name)) as HTMLButtonElement;
  const card = (city: string) => [...el.querySelectorAll('.role-c')].find((c) => c.querySelector('h4')?.textContent?.includes(city))!;
  const names = (c: Element) => [...c.querySelectorAll('.role-n')].map((b) => b.textContent || '');
  try {
    await act(async () => root.render(h(Places)));
    const cityTab = [...el.querySelectorAll('[role="tab"]')].find((b) => /🏙️ City \(2\)/.test(b.textContent || '')) as HTMLButtonElement;
    expect(cityTab).toBeTruthy();
    await act(async () => cityTab.click());

    // every requested view is offered (plus the usual Analytics / Group by)
    expect(views().map((b) => (b.textContent || '').trim())).toEqual([
      '☰ Table', '▦ Gallery', '¶ List', '🏙️ By city', '🧭 By direction', '🗺️ Map', '📊 Analytics', '🗂️ Group by',
    ]);
    expect([...el.querySelectorAll('button')].some((b) => /Add city/.test(b.textContent || ''))).toBe(true);

    // the grouped-by-city view stays the default, and the standard views all render
    expect(view('By city').getAttribute('aria-pressed')).toBe('true');
    expect(el.querySelector('.role-c')).not.toBeNull();
    await act(async () => view('Gallery').click());
    expect(el.querySelector('.cgrid')).not.toBeNull();
    await act(async () => view('Table').click());
    expect(el.querySelector('.card.tw table')).not.toBeNull();
    await act(async () => view('List').click());
    expect(el.querySelector('.card.lines')).not.toBeNull();
    await act(async () => view('By direction').click());
    expect(el.textContent).toContain('Show distances from where I am');
    await act(async () => view('Map').click());
    expect(el.textContent).toContain('to see your places on the map');

    // By city groups every kind of place by its city, with a No city card
    await act(async () => view('By city').click());
    expect([...el.querySelectorAll('.role-c h4')].map((h) => h.textContent)).toEqual(['🏙️ Delhi 2', '🏙️ Gurugram 2', '🚫 No city 1']);
    expect(names(card('Delhi'))).toEqual(['📍Home', '🏨Oberoi']);
    expect(names(card('Gurugram'))).toEqual(['📍Office', '🏢Tower B']);
    expect(names(card('No city'))).toEqual(['📍Farmhouse']);

    // ＋ Add city makes a place-like city which is immediately usable as a City on other places
    const add = [...el.querySelectorAll('button')].find((b) => /Add city/.test(b.textContent || '')) as HTMLButtonElement;
    await act(async () => add.click());
    const form = el.querySelector('form') as HTMLFormElement;
    expect(form).toBeTruthy();
    expect((form.elements.namedItem('ptype') as HTMLSelectElement).value).toBe('City');
    (form.elements.namedItem('title') as HTMLInputElement).value = 'Pune';
    await act(async () => { form.requestSubmit(); });
    const made = data.plc.find((r) => r.title === 'Pune');
    expect(made).toMatchObject({ ptype: 'City', city: 'Pune' });
  } finally {
    await act(async () => root.unmount());
    el.remove();
    localStorage.removeItem('lifemgr-places-view');
    localStorage.removeItem('lifemgr-view-city');
    history.replaceState(null, '', '/');
  }
});
