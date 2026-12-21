import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { MapsSetup } from '@googlemaps/react';
import './globals.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: '450 Sutter Dental Studio — Storefront, Directions & Booking',
  description:
    'San Francisco multi-specialty dental clinic storefront featuring live Google Places details, interactive coverage map, Street View entrance preview, multi-modal directions, and appointment booking.',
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
          }}
        />
        {children}
      </body>
    </html>
  );
}
