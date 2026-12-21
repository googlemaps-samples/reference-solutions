export function formatDistance(meters?: number | null): string {
  if (meters == null || !Number.isFinite(meters)) {
    return '--';
  }
  const miles = meters / 1609.344;
  if (miles < 0.1) {
    return `${Math.round(meters)} m`;
  }
  return `${miles.toFixed(1)} mi (${(meters / 1000).toFixed(1)} km)`;
}

export function formatDuration(millis?: number | null): string {
  if (millis == null || !Number.isFinite(millis)) {
    return '--';
  }
  const totalMinutes = Math.max(1, Math.round(millis / 60000));
  if (totalMinutes < 60) {
    return `${totalMinutes} min`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours} hr ${mins} min` : `${hours} hr`;
}

export function formatCoordinates(pos: google.maps.LatLngLiteral): string {
  return `${pos.lat.toFixed(4)}, ${pos.lng.toFixed(4)}`;
}
