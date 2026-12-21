import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import { MapsSetup } from '@googlemaps/react';
import type { ReactNode } from 'react';
import './globals.css';

export const dynamic = 'force-dynamic';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
});

export const metadata: Metadata = {
  title: 'Denver–Boulder Multi-Modal Commute & Elevation Tracker',
  description:
    'Compare Driving, Cycling, Walking, and Transit routes across the Denver–Boulder corridor with live Routes API alternatives, route modifiers, and Elevation API terrain profiles.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const apiKey = process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY'] ?? '';

  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body>
        <MapsSetup
          options={{
            key: apiKey,
            v: 'weekly',
            solutionChannel: 'gmp_git_agentsamples_v1.0.0',
          }}
        />
        {children}
      </body>
    </html>
  );
}
