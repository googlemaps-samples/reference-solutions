import { FleetDispatchDashboard } from '@/components/FleetDispatchDashboard';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const rawKey = process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY'] ?? '';
  const hasApiKey = Boolean(
    rawKey.trim() && rawKey.trim() !== 'your_google_maps_api_key_here'
  );

  return <FleetDispatchDashboard hasApiKey={hasApiKey} />;
}
