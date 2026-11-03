import { expect, it } from 'vitest';
import { C } from '@/lib/config';

it('offers an optional notes field when adding a habit', () => {
  const notes = C.hab.f.find((field) => field.n === 'notes');
  expect(notes).toMatchObject({ l: 'Notes / description', t: 'text', opt: true });
});
