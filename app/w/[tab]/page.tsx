import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { WIDGETS, widgetBySlug } from '@/lib/widgets';
import { WidgetInstall } from '@/components/WidgetInstall';

export const dynamicParams = false;
export const generateStaticParams = () => WIDGETS.map((w) => ({ tab: w.slug }));

// its own manifest and icon, so "Add to Home screen" here makes an icon for this page alone
export async function generateMetadata({ params }: { params: Promise<{ tab: string }> }): Promise<Metadata> {
  const w = widgetBySlug((await params).tab);
  if (!w) return {};
  return {
    title: `${w.name} · Life Manager`,
    manifest: `/w/${w.slug}/manifest.webmanifest`,
    appleWebApp: { capable: true, title: w.name, statusBarStyle: 'default' },
    icons: { icon: `/w/${w.slug}/icon`, apple: `/w/${w.slug}/icon` },
  };
}

export default async function WidgetPage({ params }: { params: Promise<{ tab: string }> }) {
  const w = widgetBySlug((await params).tab);
  if (!w) notFound();
  return <WidgetInstall w={w} />;
}
