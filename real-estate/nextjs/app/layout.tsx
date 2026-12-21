import type { Metadata } from 'next';
import { MapsSetup } from '@googlemaps/react';
import type { ReactNode } from 'react';
import './globals.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'SF Real Estate, Parcel & Commute Explorer | Next.js + Google Maps Platform',
  description:
    'Split-screen San Francisco real estate search with price-pill Advanced Markers, Marker Clustering, cadastral parcel polygons, Terra Draw search areas, Street View, 5km Places discovery, and Routes API commute ETAs.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const apiKey = (process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY'] ?? '').trim();

  return (
    <html lang="en">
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
