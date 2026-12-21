import { SpatialWorkbench } from '@/components/SpatialWorkbench';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const rawKey = process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY'] ?? '';
  const hasApiKey = Boolean(rawKey && rawKey !== 'your_google_maps_api_key_here');

  return <SpatialWorkbench hasApiKey={hasApiKey} />;
}
