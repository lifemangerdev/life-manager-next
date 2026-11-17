// @vitest-environment jsdom
import { createElement as h, act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it } from 'vitest';
import { genPassword, PasswordInput } from '@/components/Crud';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

it('🎲 a generated password is strong: 16 characters, upper, lower, digit and symbol', () => {
  for (let i = 0; i < 20; i++) {
    const p = genPassword();
    expect(p).toHaveLength(16);
    expect(p).toMatch(/[A-Z]/); expect(p).toMatch(/[a-z]/); expect(p).toMatch(/[2-9]/); expect(p).toMatch(/[!@#$%^&*\-_=+?]/);
    expect(p).not.toMatch(/[0O1lI]/);
  }
});

it('🎲 shows the generated password first: use it, try another, or cancel (replacing one already there only when you say so)', async () => {
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => {} }, configurable: true });
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(PasswordInput, { name: 'pw', defaultValue: 'old-secret', generate: true })); });
  const box = el.querySelector('input') as HTMLInputElement;
  const btn = (t: string) => [...el.querySelectorAll('button')].find((b) => b.textContent === t) as HTMLButtonElement;
  await act(async () => { (el.querySelector('.password-gen') as HTMLButtonElement).click(); });
  const shown = el.querySelector('.password-cand-v')!.textContent!;
  expect(shown).toHaveLength(16);
  expect(el.textContent).toContain('Replace the current password with:');
  expect(box.value).toBe('old-secret'); // nothing changed yet
  await act(async () => { btn('🎲 Another').click(); });
  expect(el.querySelector('.password-cand-v')!.textContent).not.toBe(shown);
  await act(async () => { btn('Cancel').click(); });
  expect(box.value).toBe('old-secret');
  expect(el.querySelector('.password-cand')).toBeNull();
  await act(async () => { (el.querySelector('.password-gen') as HTMLButtonElement).click(); });
  const next = el.querySelector('.password-cand-v')!.textContent!;
  await act(async () => { btn('✓ Replace with this').click(); });
  expect(box.value).toBe(next);
});

it('no generator on a password box unless asked (e.g. logging in)', async () => {
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(PasswordInput, { name: 'cur' })); });
  expect(el.querySelector('.password-gen')).toBeNull();
});
