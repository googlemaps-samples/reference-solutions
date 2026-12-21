export function getServerGoogleMapsApiKey(): string {
  return (
    process.env['GOOGLE_MAPS_API_KEY'] ||
    process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY'] ||
    ''
  ).trim();
}

export const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
} as const;
