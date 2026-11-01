// NEXT_DIST_DIR lets a second dev server (e.g. for testing) build into its own folder instead of sharing .next.
// MOBILE=1 builds a static copy into out/ for the Android app (Capacitor serves it from inside the app).
/** @type {import('next').NextConfig} */
const mobile = process.env.MOBILE === '1';
// sent with every page: no framing by other sites, no plugin or injected-base tricks, and only this site's own use of camera and mic
const SECURITY_HEADERS = [
  { key: 'Content-Security-Policy', value: "object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'" },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(self), microphone=(self), geolocation=(self), payment=(), usb=(), bluetooth=(), serial=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  ...(mobile ? {} : { headers: async () => [{ source: '/:path*', headers: SECURITY_HEADERS }] }),
  distDir: process.env.NEXT_DIST_DIR || '.next',
  ...(mobile ? { output: 'export', images: { unoptimized: true } } : {}),
};
export default nextConfig;
