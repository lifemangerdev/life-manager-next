/*
 * 📲 Home-screen shortcuts ("widget apps"): each main page of the sidebar can be added to the phone's home screen as its
 * own icon (Android "Add to Home screen" / "Install", iPhone "Add to Home Screen") that opens straight on that page,
 * e.g. 🗓️ Schedule or 🥗 Diet. Each is /w/<page>: its own manifest (own id, name and icon), opening the app there.
 */
import { NAV } from './config';
import { routePath, slugify } from './slug';

export type Widget = { k: string; slug: string; name: string; ic: string; path: string; color: string };
// a colour each, so the icons tell apart on the home screen
const COLORS = ['#2f7a5b', '#3b6fd8', '#c2410c', '#7c3aed', '#0e7490', '#b45309', '#be185d', '#15803d', '#4f46e5', '#0f766e'];
// Installed Time Logger shortcuts retain their manifest ID after the label change.
const widgetSlugs: Record<string, string> = { home: 'overview', timer: 'time-tracker' };
export const WIDGETS: Widget[] = NAV.filter((n) => n.k !== 'feedback').map((n, i) => ({
  k: n.k, slug: widgetSlugs[n.k] || slugify(n.t), name: n.t, ic: n.i, path: routePath(n.k, ''), color: COLORS[i % COLORS.length],
}));
export const widgetBySlug = (slug: string) => WIDGETS.find((w) => w.slug === slug);
/** The widget page's manifest: its own app (id), opening on its page. */
export const widgetManifest = (w: Widget) => ({
  id: `/w/${w.slug}`,
  name: `${w.name} · Life Manager`,
  short_name: w.name.length > 12 ? w.name.split(' ')[0] : w.name,
  description: `Opens Life Manager on ${w.name}.`,
  start_url: `/w/${w.slug}?open=1`,
  scope: '/',
  display: 'standalone',
  background_color: '#f6f5f1',
  theme_color: w.color,
  icons: [
    { src: `/w/${w.slug}/icon`, sizes: '512x512', type: 'image/png' },
    { src: `/w/${w.slug}/icon`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
});
