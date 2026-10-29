// NEXT_DIST_DIR lets a second dev server (e.g. for testing) build into its own folder instead of sharing .next.
// MOBILE=1 builds a static copy into out/ for the Android app (Capacitor serves it from inside the app).
/** @type {import('next').NextConfig} */
const mobile = process.env.MOBILE === '1';
const nextConfig = {
  reactStrictMode: true,
  distDir: process.env.NEXT_DIST_DIR || '.next',
  ...(mobile ? { output: 'export', images: { unoptimized: true } } : {}),
  // server routes are named route.server.ts: the website builds them, the Android app's static copy (which can't run them) leaves them out
  pageExtensions: mobile ? ['tsx', 'ts', 'jsx', 'js'] : ['tsx', 'ts', 'jsx', 'js', 'server.ts'],
};
export default nextConfig;
