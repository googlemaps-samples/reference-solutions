import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { MapsSetup } from '@googlemaps/react';
import './globals.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Fulton Market Express | Live Order Tracking & Delivery Checkout',
  description:
    'Chicago on-demand restaurant and grocery delivery checkout with Places Autocomplete, Address Validation API, polygon & 8 km zone verification, Routes API pricing, and live courier tracking.',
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
