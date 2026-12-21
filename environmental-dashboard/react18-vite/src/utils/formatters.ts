import type { RgbColor, TemperatureValue, UnitsSystem } from '../types/environmental';

export function formatTemperature(temp?: TemperatureValue): string {
  if (typeof temp?.degrees !== 'number' || !Number.isFinite(temp.degrees)) {
    return '--';
  }
  const unitLabel = temp.unit === 'CELSIUS' ? '°C' : '°F';
  return `${Math.round(temp.degrees)}${unitLabel}`;
}

export function formatWindSpeed(speed?: { value?: number; unit?: string }): string {
  if (typeof speed?.value !== 'number' || !Number.isFinite(speed.value)) {
    return '--';
  }
  const unit = speed.unit === 'KILOMETERS_PER_HOUR' ? 'km/h' : 'mph';
  return `${Math.round(speed.value)} ${unit}`;
}

export function formatCardinal(cardinal?: string): string {
  if (!cardinal) return '';
  return cardinal
    .replace(/_NORTHWEST/g, 'NW')
    .replace(/_NORTHEAST/g, 'NE')
    .replace(/_SOUTHWEST/g, 'SW')
    .replace(/_SOUTHEAST/g, 'SE')
    .replace(/NORTH/g, 'N')
    .replace(/SOUTH/g, 'S')
    .replace(/EAST/g, 'E')
    .replace(/WEST/g, 'W')
    .replace(/_/g, '');
}

export function formatDisplayDate(date?: { year: number; month: number; day: number }, index?: number): string {
  if (!date?.year || !date?.month || !date?.day) {
    return index === 0 ? 'Today' : `Day ${(index ?? 0) + 1}`;
  }
  if (index === 0) return 'Today';
  const dt = new Date(Date.UTC(date.year, date.month - 1, date.day));
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatRgbColor(color?: RgbColor, fallback = '#0f766e'): string {
  if (!color) return fallback;
  const rawR = color.red ?? 0;
  const rawG = color.green ?? 0;
  const rawB = color.blue ?? 0;
  const is255Scale = rawR > 1 || rawG > 1 || rawB > 1;
  const r = Math.round(is255Scale ? rawR : rawR * 255);
  const g = Math.round(is255Scale ? rawG : rawG * 255);
  const b = Math.round(is255Scale ? rawB : rawB * 255);
  if (r === 0 && g === 0 && b === 0) return fallback;
  return `rgb(${r}, ${g}, ${b})`;
}

export function formatPollutantUnit(units?: string): string {
  if (!units) return '';
  if (units === 'PARTS_PER_BILLION') return 'ppb';
  if (units === 'MICROGRAMS_PER_CUBIC_METER') return 'µg/m³';
  return units.toLowerCase();
}

export function formatArea(areaMeters2: number | undefined, unitsSystem: UnitsSystem): string {
  if (typeof areaMeters2 !== 'number' || !Number.isFinite(areaMeters2)) {
    return '--';
  }
  if (unitsSystem === 'IMPERIAL') {
    const sqFt = areaMeters2 * 10.7639;
    return `${Math.round(sqFt).toLocaleString('en-US')} sq ft`;
  }
  return `${Math.round(areaMeters2).toLocaleString('en-US')} m²`;
}

export function formatWeatherIconUrl(iconBaseUri?: string): string | null {
  if (!iconBaseUri) return null;
  if (iconBaseUri.endsWith('.svg') || iconBaseUri.endsWith('.png')) {
    return iconBaseUri;
  }
  return `${iconBaseUri}.svg`;
}

export function formatCoords(lat: number, lng: number): string {
  return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
}
