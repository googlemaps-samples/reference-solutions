import type { GoogleColor, UnitsSystem } from '../types/environmental';

export function formatTemperature(
  degrees: number | undefined,
  unit: string | undefined,
  unitsSystem: UnitsSystem,
): string {
  if (typeof degrees !== 'number' || !Number.isFinite(degrees)) return '—';
  const suffix =
    unit === 'FAHRENHEIT' || (unit === undefined && unitsSystem === 'IMPERIAL')
      ? '°F'
      : '°C';
  return `${Math.round(degrees)}${suffix}`;
}

export function formatWindSpeed(
  value: number | undefined,
  unit: string | undefined,
  unitsSystem: UnitsSystem,
): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  const suffix =
    unit === 'MILES_PER_HOUR' || (unit === undefined && unitsSystem === 'IMPERIAL')
      ? 'mph'
      : 'km/h';
  return `${Math.round(value)} ${suffix}`;
}

export function formatCardinal(cardinal: string | undefined): string {
  if (!cardinal) return '';
  return cardinal
    .replaceAll('NORTH', 'N')
    .replaceAll('SOUTH', 'S')
    .replaceAll('EAST', 'E')
    .replaceAll('WEST', 'W')
    .replaceAll('_', '');
}

export function formatForecastDate(displayDate?: {
  year: number;
  month: number;
  day: number;
}): string {
  if (!displayDate) return '—';
  const dt = new Date(Date.UTC(displayDate.year, displayDate.month - 1, displayDate.day));
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatGoogleColor(
  color?: GoogleColor,
  fallback = '#16a34a',
): string {
  if (!color) return fallback;
  const rRaw = color.red ?? 0;
  const gRaw = color.green ?? 0;
  const bRaw = color.blue ?? 0;
  const is255 = rRaw > 1 || gRaw > 1 || bRaw > 1;
  const r = Math.round(is255 ? rRaw : rRaw * 255);
  const g = Math.round(is255 ? gRaw : gRaw * 255);
  const b = Math.round(is255 ? bRaw : bRaw * 255);
  if (r === 0 && g === 0 && b === 0) return fallback;
  return `rgb(${r}, ${g}, ${b})`;
}

export function formatPollutantUnit(units?: string): string {
  if (!units) return '';
  if (units === 'PARTS_PER_BILLION') return 'ppb';
  if (units === 'MICROGRAMS_PER_CUBIC_METER') return 'µg/m³';
  return units.toLowerCase();
}

export function formatRoofArea(
  areaMeters2: number | undefined,
  unitsSystem: UnitsSystem,
): string {
  if (typeof areaMeters2 !== 'number' || !Number.isFinite(areaMeters2)) return '—';
  if (unitsSystem === 'IMPERIAL') {
    const sqFt = Math.round(areaMeters2 * 10.76391);
    return `${sqFt.toLocaleString('en-US')} sq ft`;
  }
  return `${Math.round(areaMeters2).toLocaleString('en-US')} m²`;
}

export function getUpiBadgeColor(value: number | undefined): string {
  switch (value) {
    case 0:
      return '#64748b';
    case 1:
      return '#16a34a';
    case 2:
      return '#65a30d';
    case 3:
      return '#d97706';
    case 4:
      return '#ea580c';
    case 5:
      return '#dc2626';
    default:
      return '#64748b';
  }
}
