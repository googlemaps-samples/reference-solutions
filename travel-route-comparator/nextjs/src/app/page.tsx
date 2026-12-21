import { TravelRouteComparator } from '@/components/TravelRouteComparator';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const publicKey = process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY'] ?? '';
  const missingApiKey =
    !publicKey.trim() || publicKey.includes('your_google_maps_api_key');

  return <TravelRouteComparator missingApiKey={missingApiKey} />;
}
