import type {
  AirQualityColor,
  AirQualityResponse,
  UnitsSystem,
  WeatherTemperature,
  WeatherWind
} from '#lib/types/environmental';

export function formatCoords(lat: number, lng: number): string {
  return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
}

export function formatTemp(temp: WeatherTemperature | undefined): string {
  if (!temp || typeof temp.degrees !== 'number') return '—';
  const symbol = temp.unit === 'FAHRENHEIT' ? '°F' : '°C';
  return `${Math.round(temp.degrees)}${symbol}`;
}

export function formatWind(wind: WeatherWind | undefined): string {
  if (!wind?.speed || typeof wind.speed.value !== 'number') return '—';
  const unit = wind.speed.unit === 'MILES_PER_HOUR' ? 'mph' : 'km/h';
  const cardinal = wind.direction?.cardinal
    ? ` ${wind.direction.cardinal
        .replace(/_/g, ' ')
        .split(' ')
        .map((part) => part[0] ?? '')
        .join('')}`
    : '';
  return `${Math.round(wind.speed.value)} ${unit}${cardinal}`;
}

export function formatForecastDayName(date?: { year: number; month: number; day: number }): string {
  if (!date) return '—';
  const d = new Date(Date.UTC(date.year, date.month - 1, date.day));
  return d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
}

export function formatAqiColor(color?: AirQualityColor): string {
  if (!color) return '#0f766e';
  const r = color.red ?? 0;
  const g = color.green ?? 0;
  const b = color.blue ?? 0;
  // Air Quality API returns 0..1 floats (or occasionally 0..255 in older docs)
  const scale = r <= 1 && g <= 1 && b <= 1 ? 255 : 1;
  const ri = Math.round(r * scale);
  const gi = Math.round(g * scale);
  const bi = Math.round(b * scale);
  return `rgb(${ri}, ${gi}, ${bi})`;
}

export function getPrimaryAqiIndex(aq: AirQualityResponse | null) {
  if (!aq?.indexes?.length) return null;
  return aq.indexes.find((idx) => idx.code === 'usa_epa') ?? aq.indexes[0];
}

export function formatPollenColor(color?: {
  red?: number;
  green?: number;
  blue?: number;
}): string {
  if (!color) return '#64748b';
  const r = Math.round((color.red ?? 0) * 255);
  const g = Math.round((color.green ?? 0) * 255);
  const b = Math.round((color.blue ?? 0) * 255);
  if (r === 0 && g === 0 && b === 0) return '#64748b';
  return `rgb(${r}, ${g}, ${b})`;
}

export function formatArea(areaMeters2: number | undefined, units: UnitsSystem): string {
  if (typeof areaMeters2 !== 'number' || !Number.isFinite(areaMeters2)) return '—';
  if (units === 'IMPERIAL') {
    const sqFt = Math.round(areaMeters2 * 10.7639);
    return `${sqFt.toLocaleString('en-US')} sq ft`;
  }
  return `${Math.round(areaMeters2).toLocaleString('en-US')} m²`;
}

export function formatNumber(value: number | undefined, decimals = 0): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
}

export function formatHealthGroupLabel(key: string): string {
  const labels: Record<string, string> = {
    generalPopulation: 'General Public',
    elderly: 'Older Adults',
    lungDiseasePopulation: 'Lung Sensitivity',
    heartDiseasePopulation: 'Heart Conditions',
    athletes: 'Outdoor Athletes',
    pregnantWomen: 'Pregnant Individuals',
    children: 'Children'
  };
  return labels[key] ?? key;
}
