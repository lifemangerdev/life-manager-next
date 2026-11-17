import { beforeEach, expect, it } from 'vitest';
import { releasePopup, resetPopups, takePopup } from '@/lib/popupTurn';

beforeEach(resetPopups);

it('🪧 mood and water reminders never show together: the second waits its turn', () => {
  expect(takePopup('mood', 0)).toBe(true);
  expect(takePopup('water', 1000)).toBe(false); // mood is open
  expect(takePopup('mood', 2000)).toBe(true); // its own turn still
  releasePopup('mood', 10_000);
  expect(takePopup('water', 30_000)).toBe(false); // a minute's gap after one closes
  expect(takePopup('water', 70_000)).toBe(true);
  releasePopup('mood', 80_000); // not the holder: changes nothing
  expect(takePopup('sit', 90_000)).toBe(false);
});
