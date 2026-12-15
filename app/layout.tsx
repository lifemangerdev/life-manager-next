import type { Metadata, Viewport } from 'next';
import { Roboto_Flex } from 'next/font/google';
import './globals.css';
import './material.css';
import { InstallApp } from '@/components/InstallApp';
import { ButtonTooltips } from '@/components/ButtonTooltips';
import { UpdateCheck } from '@/components/UpdateCheck';

const roboto = Roboto_Flex({ subsets: ['latin'], variable: '--font-roboto', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://life-manager-next.vercel.app'),
  title: 'Life Manager',
  description: 'Finance, health, work, relationships, todos, habits, journal and more in one place.',
  manifest: '/manifest.webmanifest',
  applicationName: 'Life Manager',
  appleWebApp: { capable: true, title: 'Life Manager', statusBarStyle: 'default' },
  icons: { icon: '/icon-192.png', apple: '/apple-touch-icon.png' },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#2f7a5b' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={roboto.variable} suppressHydrationWarning>
      <body>
        <InstallApp />
        <UpdateCheck />
        {children}
        <ButtonTooltips />
      </body>
    </html>
  );
}
