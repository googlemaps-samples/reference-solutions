import type { Metadata } from 'next';
import { MapsSetup } from '@googlemaps/react';
import type { ReactNode } from 'react';
import './globals.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'London Local — Hyperlocal Neighborhood Directory & Spot Mapper',
  description:
    'Discover Central London neighborhoods, compare nearby restaurants, cafes, museums, and parks within 5 km, and pin community spots using Google Maps Platform.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const apiKey = process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY'] ?? '';

  return (
    <html lang="en">
      <body>
        <MapsSetup
          options={{
            key: apiKey,
            v: 'weekly',
            solutionChannel: 'gmp_git_agentsamples_v1.0.0',
            language: 'en',
            region: 'GB',
          }}
        />
        {children}
      </body>
    </html>
  );
}
