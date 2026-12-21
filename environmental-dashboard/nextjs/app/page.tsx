import { EnvironmentalDashboard } from '@/components/EnvironmentalDashboard';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const hasApiKey = Boolean(
    process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY']?.trim() ||
      process.env['GOOGLE_MAPS_API_KEY']?.trim(),
  );
  const hasMapsJsKey = Boolean(
    process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY']?.trim(),
  );

  return (
    <EnvironmentalDashboard
      hasApiKey={hasApiKey}
      hasMapsJsKey={hasMapsJsKey}
    />
  );
}
