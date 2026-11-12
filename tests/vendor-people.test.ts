// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const rows: Record<string, any[]> = {
  biz: [{ id: 1, name: 'Bakery', status: 'Active' }],
  wk: [{ id: 2, company: 'Office' }],
  ven: [{ id: 10, name: 'Flour Company', share: 'Work', biz: ['1'] }, { id: 11, name: 'Office Supplier', share: 'Work', biz: ['wk:2'] }],
  con: [{ id: 20, name: 'Supplier Person', side: 'Professional', biz: ['1'], isVen: true, org: ['ven:10'] }, { id: 21, name: 'Other Business Person', side: 'Professional', biz: ['3'], isVen: true }],
};
const add = vi.fn(), patch = vi.fn();
const store: any = { S: { prof: {}, me: {} }, list: (k: string) => rows[k] || [], add, patch, del() {}, setKey() {}, replaceAll() {}, vault: 'off' };
const shown: Record<string, any> = {};
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/components/Crud', async (o) => ({ ...(await o<any>()), Crud: (props: any) => {
  shown[props.k] = props;
  return h('div', { 'data-directory': props.k }, rows[props.k]?.filter(props.filter || (() => true)).map((r) => r.name).join(', '));
} }));

it('separates work organizations from their people and never creates an organization from a person', async () => {
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Contacts } = await import('@/components/pages/people');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  const click = async (label: string) => {
    const button = [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === label);
    expect(button, label).toBeTruthy();
    await act(async () => { button!.click(); });
  };
  await act(async () => { root.render(h(Contacts)); });
  await click('🏢 Bakery');
  expect([...el.querySelectorAll('button')].some((b) => b.textContent?.trim() === '🏢 Organizations')).toBe(false);
  expect([...el.querySelectorAll('button')].some((b) => b.textContent?.trim() === '🗓️ Attendance')).toBe(false);
  await click('👤 Vendor People');
  expect(el.querySelector('[data-directory="con"]')?.textContent).toBe('Supplier Person');
  expect(shown.con.defaults).toMatchObject({ biz: '1', isVen: 'on', side: 'Professional' });
  add.mockClear(); patch.mockClear();
  await act(async () => { shown.con.onAdded(rows.con[0]); shown.con.onEdited(rows.con[0], { ...rows.con[0], name: 'Updated Person' }); });
  expect(add.mock.calls.some(([k]) => k === 'ven')).toBe(false);
  expect(patch.mock.calls.some(([k]) => k === 'ven')).toBe(false);
  await click('🏢 Office');
  await click('👤 Vendor People');
  expect(el.querySelector('[data-directory="con"]')?.textContent).toBe('');
  const { VendorDirectory } = await import('@/components/pages/lists');
  await act(async () => { root.render(h(VendorDirectory, { business: 'wk:2' })); });
  expect(el.querySelector('[data-directory="ven"]')?.textContent).toBe('Office Supplier');
  await act(async () => { root.unmount(); });
  el.remove();
});

it('filters Team status tabs, treats existing members as active, and presets new applicants', async () => {
  window.history.replaceState({}, '', '/');
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  rows.con.push(
    { id: 30, name: 'Existing Member', side: 'Professional', biz: ['1'], prel: ['Team'] },
    { id: 31, name: 'Candidate', side: 'Professional', biz: ['1'], prel: ['Team'], teamStatus: 'Applicant' },
    { id: 32, name: 'Former Member', side: 'Professional', biz: ['1'], prel: ['Team'], teamStatus: 'Left' },
    { id: 33, name: 'Other Work Candidate', side: 'Professional', biz: ['wk:2'], prel: ['Team'], teamStatus: 'Applicant' },
  );
  const { Contacts } = await import('@/components/pages/people');
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  const click = async (label: string) => {
    const button = [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === label);
    expect(button, label).toBeTruthy();
    await act(async () => { button!.click(); });
  };
  await act(async () => { root.render(h(Contacts)); });
  await click('🏢 Bakery'); await click('👥 Team');
  expect(el.querySelector('[data-directory="con"]')?.textContent).toBe('Existing Member');
  await click('📝 Applicant');
  expect(el.querySelector('[data-directory="con"]')?.textContent).toBe('Candidate');
  expect(shown.con.defaults).toMatchObject({ biz: '1', prel: ['Team'], teamStatus: 'Applicant' });
  await click('🚪 Left');
  expect(el.querySelector('[data-directory="con"]')?.textContent).toBe('Former Member');
  await click('✅ Active');
  expect(el.querySelector('[data-directory="con"]')?.textContent).toBe('Existing Member');
  expect([...el.querySelectorAll('button')].some((b) => b.textContent?.trim() === '🗓️ Attendance')).toBe(true);
  await act(async () => { root.unmount(); }); el.remove();
});

it('gives Wayvane Operator and Broker tabs with matching contacts and new-contact defaults', async () => {
  window.history.replaceState({}, '', '/');
  const { setScope } = await import('@/lib/scope');
  setScope('work');
  rows.biz.push({ id: 4, name: 'Wayvane', status: 'Active' });
  rows.con.push(
    { id: 40, name: 'Operator Person', side: 'Professional', biz: ['4'], bizRel: ['Operator'] },
    { id: 41, name: 'Broker Person', side: 'Professional', biz: ['4'], bizRel: ['Broker', 'Customer'] },
    { id: 42, name: 'Other Work Operator', side: 'Professional', biz: ['1'], bizRel: ['Operator'] },
  );
  const { Contacts } = await import('@/components/pages/people');
  const el = document.createElement('div'); document.body.append(el); const root = createRoot(el);
  const click = async (label: string) => {
    const button = [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === label);
    expect(button, label).toBeTruthy();
    await act(async () => { button!.click(); });
  };
  await act(async () => { root.render(h(Contacts)); });
  await click('🏢 Bakery'); await click('⚙️ Operators');
  expect(el.querySelector('[data-directory="con"]')?.textContent).toBe('Other Work Operator');
  await click('🏢 Wayvane'); await click('⚙️ Operators');
  expect(el.querySelector('[data-directory="con"]')?.textContent).toBe('Operator Person');
  expect(shown.con.defaults).toMatchObject({ biz: '4', bizRel: 'Operator' });
  expect(shown.con.tableHide).toEqual(expect.arrayContaining(['side', 'nick', 'close', 'addr']));
  expect(shown.con.hideCols).toContain('teamStatus');
  await click('🤝 Brokers');
  expect(el.querySelector('[data-directory="con"]')?.textContent).toBe('Broker Person');
  expect(shown.con.defaults).toMatchObject({ biz: '4', bizRel: 'Broker' });
  await click('🛒 Customers');
  expect(el.querySelector('[data-directory="con"]')?.textContent).toBe('Broker Person');
  expect(shown.con.hideCols).toContain('teamStatus');
  await click('👥 Team');
  expect(shown.con.hideCols).not.toContain('teamStatus');
  expect(shown.con.tableHideExtras).toContain('Follow-up');
  expect(shown.con.tableHide).toEqual(expect.arrayContaining(['side', 'nick', 'addr', 'metOnline', 'met', 'known', 'metAt', 'via', 'last', 'followOn', 'org']));
  expect(shown.con.tableHide).toEqual(expect.arrayContaining(['side', 'nick', 'close', 'addr']));
  await act(async () => { root.unmount(); }); el.remove(); setScope('all');
});

it('shows personal vendor people in Personal mode and keeps work-only vendors out', async () => {
  window.history.replaceState({}, '', '/');
  const { setScope } = await import('@/lib/scope');
  setScope('life');
  rows.con.push(
    { id: 50, name: 'Personal Plumber', side: 'Personal', bizRel: ['Vendor'], org: ['ven:10'] },
    { id: 51, name: 'Shared Vendor Person', side: 'Both', biz: ['1'], bizRel: ['Team', 'Vendor'] },
    { id: 52, name: 'Personal Friend', side: 'Personal' },
  );
  const { Contacts } = await import('@/components/pages/people');
  const el = document.createElement('div'); document.body.append(el); const root = createRoot(el);
  const click = async (label: string) => {
    const button = [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === label);
    expect(button, label).toBeTruthy();
    await act(async () => { button!.click(); });
  };
  await act(async () => { root.render(h(Contacts)); });
  await click('👤 Personal'); await click('👤 Vendor People');
  expect(el.querySelector('[data-directory="con"]')?.textContent).toBe('Personal Plumber, Shared Vendor Person');
  expect(shown.con.defaults).toMatchObject({ side: 'Personal', bizRel: 'Vendor' });
  expect(shown.con.defaults.personalVendor).toBeUndefined();
  expect(shown.con.defaults.biz).toBeUndefined();
  await act(async () => { root.unmount(); }); el.remove(); setScope('all');
});
