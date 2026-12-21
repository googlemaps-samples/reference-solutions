import { TripPlannerApp } from '@/components/TripPlannerApp';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const hasApiKey = Boolean(process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY']?.trim());
  return <TripPlannerApp hasApiKey={hasApiKey} />;
}
