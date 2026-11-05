/** The CSS colour for a colour's name (e.g. "Navy blue" → #1f2a5a), for a swatch beside it; '' when it isn't one we can show. */
const NAMED: Record<string, string> = {
  black: '#111111', white: '#ffffff', grey: '#8a8a8a', gray: '#8a8a8a', silver: '#c0c0c0', gold: '#d4af37', red: '#d62828',
  maroon: '#800000', pink: '#f4a6c1', orange: '#f28c28', yellow: '#f5d000', beige: '#e8dcc0', brown: '#7b4a2a', green: '#2e9d4f',
  olive: '#708238', blue: '#2b6cd4', 'navy blue': '#1f2a5a', navy: '#1f2a5a', 'sky blue': '#87ceeb', purple: '#7b3fb0',
  cream: '#f6efd9', 'off white': '#f3f0e8', 'dark grey': '#4a4a4a', 'light grey': '#d3d3d3', 'dark blue': '#123a7a', 'light blue': '#a9d2f2',
  'dark green': '#1d5c33', 'light green': '#9fd99a', violet: '#8f5bd6', lavender: '#c8b6e8', teal: '#1f8a8a', turquoise: '#30c6c0',
  magenta: '#d22e8c', peach: '#ffc8a2', khaki: '#c3b091', tan: '#d2b48c', charcoal: '#36454f', copper: '#b87333', 'rose gold': '#d9a08f', wine: '#722f37',
  multicolour: 'conic-gradient(#d62828, #f5d000, #2e9d4f, #2b6cd4, #7b3fb0, #d62828)', multicolor: 'conic-gradient(#d62828, #f5d000, #2e9d4f, #2b6cd4, #7b3fb0, #d62828)',
  transparent: 'repeating-conic-gradient(#d0d0d0 0 25%, #ffffff 0 50%) 50% / 6px 6px',
};
export function colourCss(name: any): string {
  const k = String(name ?? '').trim().toLowerCase();
  if (!k) return '';
  if (NAMED[k]) return NAMED[k];
  // anything else CSS knows by name, e.g. "Crimson", "Dark orange" → darkorange, or a code like #ff8800
  const css = k.replace(/\s+/g, '');
  try { if (typeof CSS !== 'undefined' && CSS.supports('color', css)) return css; } catch {}
  return /^#[0-9a-f]{3,8}$/.test(css) ? css : '';
}
