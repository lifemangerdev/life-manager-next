/**
 * 🪧 One reminder pop-up at a time: 😊 How are you feeling?, 💧 a glass of water and 🧍 stand up each take a turn, so
 * they never show together. One that comes due while another is open waits (its timer checks again each minute), and
 * the next one shows a minute after the last closes, not straight after.
 */
let holder: string | null = null, freeAt = 0;
const GAP = 60e3;

/** Take the turn for `id` (true), unless another pop-up has it or one only just closed. */
export const takePopup = (id: string, now = Date.now()) => {
  if (holder === id) return true;
  if (holder !== null || now < freeAt) return false;
  holder = id;
  return true;
};
/** `id` closed: the turn is free again after the gap. */
export const releasePopup = (id: string, now = Date.now()) => {
  if (holder !== id) return;
  holder = null;
  freeAt = now + GAP;
};
/** For tests. */
export const resetPopups = () => { holder = null; freeAt = 0; };
