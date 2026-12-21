import type { Metadata } from 'next';
import { MapsSetup } from '@googlemaps/react';
import './globals.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Miami Civic Hazard Heatmap & Safe Shelter Router',
  description:
    'Interactive disaster flood/storm hazard heatmap, citizen incident reporter, and flood-zone-bypass emergency shelter router built with Google Maps Platform.',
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
            solutionChannel: 'gmp_git_agentsamples_v1.0.0',
          }}
        />
        {children}
      </body>
    </html>
  );
}
