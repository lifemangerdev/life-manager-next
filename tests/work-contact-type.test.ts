// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it, vi } from 'vitest';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const add = vi.fn();
const store: any = { S: { prof: {}, me: {} }, list: () => [], add, patch() {}, del() {}, setKey() {}, replaceAll() {}, vault: 'off' };
vi.mock('@/lib/store', async (o) => ({ ...(await o<any>()), useStore: () => store }));
vi.mock('@/lib/scope', async (o) => ({ ...(await o<any>()), useScope: () => 'work' }));

it('always asks for a work contact type and requires an answer before saving', async () => {
  localStorage.clear(); window.history.replaceState({}, '', '/');
  (window as any).matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  const { Contacts, hasWorkRole } = await import('@/components/pages/people');
  const el = document.createElement('div'); document.body.append(el); const root = createRoot(el);
  await act(async () => { root.render(h(Contacts)); });
  await act(async () => { ([...el.querySelectorAll('button')].find((b) => b.textContent?.startsWith('＋ Add')) as HTMLButtonElement).click(); });
  const form = el.querySelector('form')!;
  expect((form.elements.namedItem('side') as HTMLSelectElement).value).toBe('Professional');
  const sections = [...form.querySelectorAll('fieldset.fsect')];
  const personal = sections.at(-1)!;
  expect(personal.querySelector('legend')?.textContent).toBe('Personal & family (optional)');
  for (const name of ['close', 'motherOf', 'childOf', 'spouse', 'sibOf', 'bplace', 'bcountry', 'bstate', 'bcity']) {
    expect(personal.querySelector(`[data-f="${name}"]`), name).toBeTruthy();
  }
  expect(sections[0].querySelector('[data-f="bizRel"]')).toBeTruthy();
  expect(sections[0].querySelector('[data-f="org"]')).toBeTruthy();
  const relationships = form.querySelector('[data-chips="bizRel"]')!;
  expect(relationships.closest('[data-f]')?.hasAttribute('hidden')).toBe(false);
  expect(relationships.querySelectorAll('input[type="hidden"]')).toHaveLength(0);
  for (const name of ['isLead', 'isCust', 'isVen']) expect(form.querySelector(`input[type=checkbox][name=${name}]`)).toBeNull();
  (form.elements.namedItem('name') as HTMLInputElement).value = 'Ashish';
  add.mockClear();
  await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  expect(add).not.toHaveBeenCalled();
  expect(el.textContent).toContain('Professional relationship is needed.');
  expect(form.querySelector('[data-f="prel"]')).toBeNull();
  expect(relationships.closest('[data-f]')?.textContent).toContain('Professional relationship');
  for (const role of ['Vendor', 'Team', 'Broker']) {
    const input = relationships.querySelector('input:not([type="hidden"])') as HTMLInputElement;
    await act(async () => {
      input.blur(); input.focus();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, role);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const option = [...relationships.querySelectorAll('.sug-list li')].find((li) => li.textContent?.includes(role));
    expect(option, role).toBeTruthy();
    await act(async () => { option!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); });
  }
  expect((form.querySelector('[data-f="teamStatus"]') as HTMLElement).hidden).toBe(false);
  await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  const contact = add.mock.calls.find(([k]) => k === 'con')?.[1];
  expect(contact).toMatchObject({ name: 'Ashish', side: 'Professional', bizRel: ['Vendor', 'Team', 'Broker'] });
  expect(hasWorkRole(contact, 'Vendor')).toBe(true);
  expect(hasWorkRole(contact, 'Team')).toBe(true);
  expect(hasWorkRole({ bizRel: 'Customer' }, 'Customer')).toBe(true);
  expect(hasWorkRole(contact, 'Customer')).toBe(false);
  expect(add.mock.calls.some(([k]) => k === 'ven')).toBe(false);
  expect(hasWorkRole({ bizRel: 'Other', isCust: true, prel: ['Team'] }, 'Customer')).toBe(false);
  expect(hasWorkRole({ bizRel: 'Other', prel: ['Team'] }, 'Team')).toBe(false);
  expect(hasWorkRole({ bizRel: 'Operator', prel: ['Team'] }, 'Team')).toBe(false);
  await act(async () => { root.unmount(); }); el.remove();
});
