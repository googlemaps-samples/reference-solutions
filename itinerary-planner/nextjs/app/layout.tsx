import type { Metadata } from 'next';
import { MapsSetup } from '@googlemaps/react';
import type { ReactNode } from 'react';
import './globals.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Multi-Day Trip Itinerary Planner, Hotels & Time Zone Hub',
  description:
    'Interactive multi-day city trip planner pre-seeded for Tokyo with live Places API (New) discovery, Time Zone API clock, numbered Advanced Markers, Routes API optimization, and Street View preview.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const apiKey = process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY']?.trim() ?? '';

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
