import type { Metadata } from 'next';
import { MapsSetup } from '@googlemaps/react';
import type { ReactNode } from 'react';
import './globals.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Hyperlocal Weather, Air Quality, Pollen & Solar Dashboard',
  description:
    'Inspect hyperlocal weather forecasts, real-time AQI and pollutants, localized tree/grass/weed pollen, and rooftop solar potential using Google Maps Platform.',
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
