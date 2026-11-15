import { ImageResponse } from 'next/og';
import { WIDGETS, widgetBySlug } from '@/lib/widgets';

export const dynamic = 'force-static';
export const dynamicParams = false;
export const generateStaticParams = () => WIDGETS.map((w) => ({ tab: w.slug }));

/** 📲 A home-screen shortcut's icon: the page's emoji on its colour (safe for round / maskable icons). */
export async function GET(_: Request, { params }: { params: Promise<{ tab: string }> }) {
  const w = widgetBySlug((await params).tab);
  if (!w) return new Response('Not found', { status: 404 });
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: w.color }}>
        <div style={{ fontSize: 260, display: 'flex' }}>{w.ic}</div>
      </div>
    ),
    { width: 512, height: 512, emoji: 'twemoji' },
  );
}
