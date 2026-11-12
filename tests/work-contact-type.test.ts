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
  const type = form.elements.namedItem('bizRel') as HTMLSelectElement;
  expect(type.closest('[data-f]')?.hasAttribute('hidden')).toBe(false);
  expect([...type.options].slice(1).map((o) => o.value)).toEqual(['Lead', 'Customer', 'Vendor', 'Team', 'Other']);
  expect(type.value).toBe('');
  for (const name of ['isLead', 'isCust', 'isVen']) expect(form.querySelector(`input[type=checkbox][name=${name}]`)).toBeNull();
  (form.elements.namedItem('name') as HTMLInputElement).value = 'Ashish';
  add.mockClear();
  await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  expect(add).not.toHaveBeenCalled();
  expect(el.textContent).toContain('Contact type is needed.');
  const relations = form.querySelector('[data-chips="prel"]')!;
  for (const name of ['Operator', 'Competitor', 'Broker']) {
    const input = relations.querySelector('input:not([type="hidden"])') as HTMLInputElement;
    await act(async () => {
      input.blur(); input.focus();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, name);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const choice = [...relations.querySelectorAll('.sug-list li')].find((li) => li.textContent?.includes(name));
    expect(choice, name).toBeTruthy();
    await act(async () => { choice!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); });
  }
  expect([...relations.querySelectorAll<HTMLInputElement>('input[type="hidden"]')].map((input) => input.value)).toEqual(['Operator', 'Competitor', 'Broker']);
  await act(async () => { type.value = 'Vendor'; type.dispatchEvent(new Event('change', { bubbles: true })); });
  await act(async () => { form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); });
  const contact = add.mock.calls.find(([k]) => k === 'con')?.[1];
  expect(contact).toMatchObject({ name: 'Ashish', side: 'Professional', bizRel: 'Vendor', prel: ['Operator', 'Competitor', 'Broker'] });
  expect(hasWorkRole(contact, 'Vendor')).toBe(true);
  expect(add.mock.calls.some(([k]) => k === 'ven')).toBe(false);
  expect(hasWorkRole({ bizRel: 'Other', isCust: true, prel: ['Team'] }, 'Customer')).toBe(false);
  expect(hasWorkRole({ bizRel: 'Other', prel: ['Team'] }, 'Team')).toBe(false);
  await act(async () => { root.unmount(); }); el.remove();
});
