/** Every async operation belongs to the account/session that started it. */
let owner = '', generation = 0;
export function setAccountOwner(id: string) { if (id !== owner) { owner = id; generation++; } }
export const accountOwner = () => owner;
export function captureAccount() {
  const id = owner, version = generation;
  return { id, current: () => owner === id && generation === version, assert: () => {
    if (owner !== id || generation !== version) throw new Error('Account changed. Please try again.');
  } };
}
