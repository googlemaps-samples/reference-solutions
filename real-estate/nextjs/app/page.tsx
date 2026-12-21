import { RealEstateExplorer } from '@/components/RealEstateExplorer';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const hasApiKey = Boolean((process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY'] ?? '').trim());

  return <RealEstateExplorer hasApiKey={hasApiKey} />;
}
