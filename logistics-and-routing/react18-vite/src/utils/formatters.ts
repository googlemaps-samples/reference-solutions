import type { VehicleStatus } from '../types/logistics';

export interface StatusStyleMeta {
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
  pinBackground: string;
  pinBorder: string;
  pinGlyphColor: string;
  shortGlyph: string;
}

export const VEHICLE_STATUS_META: Record<VehicleStatus, StatusStyleMeta> = {
  EN_ROUTE: {
    label: 'En Route',
    color: '#047857',
    bgColor: '#ECFDF5',
    borderColor: '#A7F3D0',
    pinBackground: '#059669',
    pinBorder: '#064E3B',
    pinGlyphColor: '#FFFFFF',
    shortGlyph: 'GO',
  },
  DELAYED: {
    label: 'Delayed',
    color: '#B45309',
    bgColor: '#FFFBEB',
    borderColor: '#FDE68A',
    pinBackground: '#D97706',
    pinBorder: '#78350F',
    pinGlyphColor: '#FFFFFF',
    shortGlyph: 'DL',
  },
  IDLE: {
    label: 'Idle',
    color: '#475569',
    bgColor: '#F1F5F9',
    borderColor: '#CBD5E1',
    pinBackground: '#64748B',
    pinBorder: '#334155',
    pinGlyphColor: '#FFFFFF',
    shortGlyph: 'ID',
  },
};

export function formatDistance(meters: number | null | undefined): string {
  if (meters == null || !Number.isFinite(meters)) return '—';
  const miles = meters / 1609.344;
  const km = meters / 1000;
  return `${miles.toFixed(1)} mi (${km.toFixed(1)} km)`;
}

export function formatShortMiles(meters: number | null | undefined): string {
  if (meters == null || !Number.isFinite(meters)) return '—';
  const miles = meters / 1609.344;
  return `${miles.toFixed(1)} mi`;
}

export function formatDurationSeconds(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds)) return '—';
  const totalMinutes = Math.max(1, Math.round(seconds / 60));
  if (totalMinutes < 60) {
    return `${totalMinutes} min`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours} hr ${mins} min` : `${hours} hr`;
}

export function parseGoogleDurationSeconds(duration?: string | null): number | null {
  if (!duration || typeof duration !== 'string') return null;
  const match = /^(\d+(?:\.\d+)?)s$/.exec(duration.trim());
  if (!match) return null;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) ? parsed : null;
}
