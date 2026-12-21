import { NeighborhoodDiscoveryApp } from '@/components/NeighborhoodDiscoveryApp';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const hasPublicApiKey = Boolean(
    process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY']?.trim()
  );

  return <NeighborhoodDiscoveryApp hasPublicApiKey={hasPublicApiKey} />;
}
