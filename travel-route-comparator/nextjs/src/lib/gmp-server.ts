/**
 * Resolves the Google Maps Platform API key on the server at runtime
 * using bracket lookups so Next.js never bakes secrets at build time.
 */
export function getServerMapsApiKey(): string | null {
  const serverKey = process.env['GOOGLE_MAPS_API_KEY'];
  if (serverKey && serverKey.trim() && !serverKey.includes('your_google_maps')) {
    return serverKey.trim();
  }

  const publicKey = process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY'];
  if (publicKey && publicKey.trim() && !publicKey.includes('your_google_maps')) {
    return publicKey.trim();
  }

  return null;
}

export const DENVER_BOULDER_VIEWPORT = {
  low: { latitude: 39.62, longitude: -105.45 },
  high: { latitude: 40.15, longitude: -104.82 },
};
