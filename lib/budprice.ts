/** A budget item's price per piece: its current price; with none, halfway between its minimum and ideal (or whichever of them is set). */
export const budPrice = (b: any): number => {
  if (+b?.cur) return +b.cur;
  const lo = +b?.min || 0, hi = +b?.ideal || 0;
  return lo && hi ? Math.round(((lo + hi) / 2) * 100) / 100 : hi || lo;
};
