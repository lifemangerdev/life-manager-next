import type { Metadata, Viewport } from 'next';
import './globals.css';
import './apple.css';
import { InstallApp } from '@/components/InstallApp';
import { UpdateCheck } from '@/components/UpdateCheck';

export const metadata: Metadata = {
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
    <html lang="en" suppressHydrationWarning>
      <body>
        <InstallApp />
        <UpdateCheck />
        {children}
      </body>
    </html>
  );
}
