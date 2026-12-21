import { StorefrontApp } from '@/components/StorefrontApp';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const hasApiKey = Boolean(
    process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY'] ||
      process.env['GOOGLE_MAPS_API_KEY'],
  );

  return <StorefrontApp hasApiKey={hasApiKey} />;
}
