import { expect, it } from 'vitest';
import { parseAskRequest } from '@/lib/askrequest';

it('rejects malformed chat bodies without throwing', () => {
  for (const body of [null, [], 1, {}, { messages: {} }, { messages: [null] }, { messages: [{ role: 'user', content: [] }] }, { messages: [{ role: 'system', content: 'x' }] }]) {
    expect(parseAskRequest(body)).toBeNull();
  }
});
it('preserves valid history and accepts only a date-shaped today value', () => {
  const messages = [{ role: 'user', content: 'How much did I spend?' }];
  expect(parseAskRequest({ messages, today: '2026-11-16' })).toEqual({ messages, today: '2026-11-16', provider: 'claude' });
  expect(parseAskRequest({ messages, provider: 'gemini' })?.provider).toBe('gemini');
  expect(parseAskRequest({ messages, today: '\"><bad>' })?.today).toBe('');
});
