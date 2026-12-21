export function getServerMapsApiKey(): string {
  return (
    process.env['GOOGLE_MAPS_API_KEY'] ||
    process.env['NEXT_PUBLIC_GOOGLE_MAPS_API_KEY'] ||
    ''
  ).trim();
}
