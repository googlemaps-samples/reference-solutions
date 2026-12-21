import { MapsSetup } from '@googlemaps/react';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'MetroFreight Dallas — Fleet Telematics & Dispatch Dashboard',
  description:
    'Dallas fleet telematics, Roads API GPS trace snapping, and Routes API multi-stop dispatch dashboard built with Next.js App Router and @googlemaps/react.',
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
