import { ImageResponse } from 'next/og';
import { WIDGETS, widgetBySlug } from '@/lib/widgets';

export const dynamic = 'force-static';
export const dynamicParams = false;
export const generateStaticParams = () => WIDGETS.map((w) => ({ tab: w.slug }));

/** 📲 A home-screen shortcut's icon: the page's emoji on its colour (safe for round / maskable icons). */
export async function GET(_: Request, { params }: { params: Promise<{ tab: string }> }) {
  const w = widgetBySlug((await params).tab);
  if (!w) return new Response('Not found', { status: 404 });
  const draw = (emoji: boolean) => new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: w.color }}>
        {emoji ? <div style={{ fontSize: 260, display: 'flex' }}>{w.ic}</div> : null}
      </div>
    ),
    { width: 512, height: 512, ...(emoji ? { emoji: 'twemoji' as const } : {}) },
  );
  // the emoji is downloaded while building: a network blip retries, and never fails the whole deploy (a plain icon instead)
  for (let i = 0; i < 3; i++) {
    try {
      const png = await draw(true).arrayBuffer();
      return new Response(png, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=31536000, immutable' } });
    } catch { await new Promise((r) => setTimeout(r, 1500 * (i + 1))); }
  }
  return draw(false);
}
