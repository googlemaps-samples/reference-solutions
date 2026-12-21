import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { MapsSetup } from '@googlemaps/react';
import './globals.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'NYC Spatial Intelligence Workbench | Enterprise GIS & Deck.gl Analytics',
  description:
    'Enterprise Web GIS spatial analytics workbench centered on New York City with GeoJSON district zones, deck.gl layers, Terra Draw polygon filtering, Places API (New), and Elevation API profiling.',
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
