import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

const data: Record<string, any[]> = {
  con: [{ id: 1, name: 'Asha Rao', phone: '9250696969', share: 'Personal' }, { id: 2, name: 'Old Friend', arch: true }],
  nm: [{ id: 5, name: 'Chetan Bhagat', roles: ['Author'] }],
};
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

describe('Relationships tabs', () => {
  it('include My Contacts, People logger, Figures, and Settings: no All Contacts tab (old addresses still open)', async () => {
    const { NAV } = await import('@/lib/config');
    const { parseRoute } = await import('@/lib/slug');
    const rel = NAV.find((n) => n.k === 'rel')!;
    expect(rel.subs.filter((s) => !s.scope).map((s) => s.t)).toEqual(['My Contacts', 'People logger', 'Figures', 'Settings']);
    expect(parseRoute('/relationships/contacts')).toEqual({ tab: 'rel', sub: 'contacts' });
    expect(parseRoute('/relationships/not-met')).toEqual({ tab: 'rel', sub: 'notmet' });
    expect(parseRoute('/relationships/figures')).toEqual({ tab: 'rel', sub: 'notmet' });
  });
  it('All Contacts is my contacts and figures together', async () => {
    const { AllContacts } = await import('@/components/pages/people');
    const html = renderToString(h(AllContacts));
    expect(html).toContain('Asha Rao');
    expect(html).toContain('Chetan Bhagat');
    expect(html).toContain('⭐ Figure');
    expect(html).not.toContain('Old Friend');
    expect(html).toContain('data-go="rel/notmet"');
  });
});

describe('social media buttons', () => {
  it('show only the ones filled in, each opening the profile', async () => {
    const { SocialLinks } = await import('@/components/pages/people');
    const html = renderToString(h(SocialLinks, { r: { name: 'Asha', ig: '@asha.rao', li: 'asha-rao', x: '' } }));
    expect(html).toContain('href="https://www.instagram.com/asha.rao"');
    expect(html).toContain('href="https://www.linkedin.com/in/asha-rao"');
    expect(html).not.toContain('x.com');
    expect(renderToString(h(SocialLinks, { r: { name: 'Nobody' } }))).toBe('');
  });
});

describe('Vision and Goals', () => {
  it('is the page name, and its old addresses still open it', async () => {
    const { NAV } = await import('@/lib/config');
    const { parseRoute, routePath } = await import('@/lib/slug');
    expect(NAV.find((n) => n.k === 'goals')!.t).toBe('Vision and Goals');
    expect(routePath('goals', 'x')).toBe('/vision-and-goals');
    for (const p of ['/goals', '/goals-and-todo', '/vision-and-goals']) expect(parseRoute(p)).toEqual({ tab: 'goals', sub: 'x' });
  });
});
