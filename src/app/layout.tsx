import type { Metadata } from 'next';
import { Barlow_Condensed, Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { GocDataProvider } from '@/lib/storage/context';
import { AppShell } from '@/components/layout/AppShell';
import { AuthGate } from '@/components/auth/AuthGate';

const barlowCondensed = Barlow_Condensed({
  variable: '--font-barlow-condensed',
  subsets: ['latin'],
  weight: ['600', '700', '800'],
});

const plusJakarta = Plus_Jakarta_Sans({
  variable: '--font-plus-jakarta',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
});

const jetbrainsMono = JetBrains_Mono({
  variable: '--font-jetbrains-mono',
  subsets: ['latin'],
  weight: ['500', '700'],
});

export const metadata: Metadata = {
  title: 'GOC Sports — Badminton Tournament & Live Scoring',
  description:
    'Modern badminton tournament management, round-robin league fixtures, courtside live doubles scoring, and dynamic leaderboards.',
  icons: {
    icon: '/goc-logo.jpg',
    shortcut: '/goc-logo.jpg',
    apple: '/goc-logo.jpg',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${barlowCondensed.variable} ${plusJakarta.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-[#F5F2E8] text-[#17182C] selection:bg-[#C9F34B] selection:text-[#17182C]">
        <AuthGate>
          <GocDataProvider>
            <AppShell>{children}</AppShell>
          </GocDataProvider>
        </AuthGate>
      </body>
    </html>
  );
}
