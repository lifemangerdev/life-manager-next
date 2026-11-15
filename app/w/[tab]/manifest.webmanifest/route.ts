import { WIDGETS, widgetBySlug, widgetManifest } from '@/lib/widgets';

export const dynamic = 'force-static';
export const dynamicParams = false;
export const generateStaticParams = () => WIDGETS.map((w) => ({ tab: w.slug }));

export async function GET(_: Request, { params }: { params: Promise<{ tab: string }> }) {
  const w = widgetBySlug((await params).tab);
  if (!w) return new Response('Not found', { status: 404 });
  return new Response(JSON.stringify(widgetManifest(w)), { headers: { 'Content-Type': 'application/manifest+json' } });
}
