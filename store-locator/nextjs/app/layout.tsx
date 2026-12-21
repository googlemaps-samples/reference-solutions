import type { Metadata } from 'next';
import { MapsSetup } from '@googlemaps/react';
import './globals.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'MetroGrid NYC | Multi-Branch Store, ATM & Inventory Locator',
  description:
    'Split-screen New York City flagship store, express kiosk, and 24/7 ATM locator with Marker Clustering, Places API (New), and Routes API.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const apiKey = process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY'] ?? '';

  return (
    <html lang="en">
      <body>
        <MapsSetup
          options={{
            key: apiKey,
            v: 'weekly',
            language: 'en',
            region: 'US',
            solutionChannel: 'gmp_git_agentsamples_v1.0.0',
          }}
        />
        {children}
      </body>
    </html>
  );
}
