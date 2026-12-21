import { DispatchDashboard } from '@/components/DispatchDashboard';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const hasApiKey = Boolean(process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY']);

  return <DispatchDashboard hasApiKey={hasApiKey} />;
}
