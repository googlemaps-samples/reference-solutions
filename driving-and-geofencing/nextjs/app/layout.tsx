import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Field Workforce Geofenced Attendance & Site Audit Router | Austin',
  description:
    'Geofenced field workforce attendance check-in with Terra Draw polygon zones, reverse geocoding, and multi-stop audit route optimization in Austin, TX.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
