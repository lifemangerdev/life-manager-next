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

it('🎲 fills an empty box at once; asks before replacing a password already there', async () => {
  let asked = 0, answer = false;
  (window as any).confirm = () => { asked++; return answer; };
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => {} }, configurable: true });
  const el = document.createElement('div'); document.body.append(el);
  const root = createRoot(el);
  await act(async () => { root.render(h(PasswordInput, { name: 'pw', defaultValue: '', generate: true })); });
  const box = el.querySelector('input') as HTMLInputElement;
  await act(async () => { (el.querySelector('.password-gen') as HTMLButtonElement).click(); });
  expect(asked).toBe(0);
  expect(box.value).toHaveLength(16);
  const first = box.value;
  await act(async () => { (el.querySelector('.password-gen') as HTMLButtonElement).click(); });
  expect(asked).toBe(1);
  expect(box.value).toBe(first); // said no: kept
  answer = true;
  await act(async () => { (el.querySelector('.password-gen') as HTMLButtonElement).click(); });
  expect(box.value).not.toBe(first);
});

it('no generator on a password box unless asked (e.g. logging in)', async () => {
  const el = document.createElement('div'); document.body.append(el);
  await act(async () => { createRoot(el).render(h(PasswordInput, { name: 'cur' })); });
  expect(el.querySelector('.password-gen')).toBeNull();
});
