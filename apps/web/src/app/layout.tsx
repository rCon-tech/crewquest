import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'CrewQuest',
  description: 'A game starring your friends.',
  robots: { index: false, follow: false },
  // iPhones take the home screen name and full-screen mode from here, not only from the manifest.
  appleWebApp: { capable: true, title: 'CrewQuest', statusBarStyle: 'default' },
};

export const viewport: Viewport = {
  themeColor: '#483c9c',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
