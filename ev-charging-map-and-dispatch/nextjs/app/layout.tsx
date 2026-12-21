import type { Metadata } from 'next';
import { MapsSetup } from '@googlemaps/react';
import './globals.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Seattle EV & Roadside Dispatch | On-Demand Local Services',
  description:
    'Seattle-centered on-demand roadside assistance, auto repair, and EV fast-charging locator & dispatch built with Google Maps Platform and Next.js App Router.',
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
