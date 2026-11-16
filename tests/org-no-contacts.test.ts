// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const data: Record<string, any[]> = { ven: [{ id: 1, name: 'Fresh Mart', isLead: true, share: 'Work' }], con: [{ id: 2, name: 'Ravi Kumar', side: 'Professional', bizRel: ['Lead'] }] };
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => data[k] || [], add() {}, del() {}, patch() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));

it('🏢 Lists › Organization: organizations only, no 👥 Contacts section (in All, Leads, Customers)', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Organization } = await import('@/components/pages/lists');
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(Organization)); });
  const heads = () => [...el.querySelectorAll('h3')].map((x) => x.textContent || '');
  expect(heads().some((t) => /👥 Contacts/.test(t))).toBe(false);
  expect(el.textContent).not.toContain('Ravi Kumar');
  for (const t of ['🎯 Leads', '🛒 Customers']) {
    await act(async () => { ([...el.querySelectorAll('.sub button')].find((b) => b.textContent === t) as HTMLButtonElement).click(); });
    expect(heads().some((x) => /👥 Contacts/.test(x)), t).toBe(false);
  }
});
