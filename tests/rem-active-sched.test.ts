import { expect, it } from 'vitest';
import { activeSched, remOn } from '@/components/pages/planner';
import { holdMic, micHeld } from '@/lib/speech';

it('🔔 reminders come from the schedule that’s on (early bird or night owl)', () => {
  expect(activeSched({})).toBe('schi');
  expect(activeSched({ schedOn: 'owl' })).toBe('scho');
  expect(remOn({}, 'schi')).toBe(true); expect(remOn({}, 'scho')).toBe(false);
  expect(remOn({ schedOn: 'owl' }, 'scho')).toBe(true); expect(remOn({ schedOn: 'owl' }, 'schi')).toBe(false);
  expect(remOn({ schedOn: 'owl', remSchi: 'on' }, 'schi')).toBe(false); // one schedule rings, never both
  expect(remOn({ schedOn: 'owl', remSchi: 'off' }, 'scho')).toBe(false); // the switch still turns it off
});

it('🎙️ a ringing reminder holds the mic', () => {
  holdMic(true); expect(micHeld()).toBe(true);
  holdMic(false); expect(micHeld()).toBe(false);
});
