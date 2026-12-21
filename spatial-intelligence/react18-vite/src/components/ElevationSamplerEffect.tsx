import { useEffect, useRef } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import type { ElevationProfile, ElevationSamplePoint } from '../types/gis';

interface ElevationSamplerEffectProps {
  requestKey: string;
  scopeLabel: string;
  sampleCoords: Array<{ lat: number; lng: number; label: string }>;
  onProfileUpdate: (profile: ElevationProfile) => void;
}

export function ElevationSamplerEffect({
  requestKey,
  scopeLabel,
  sampleCoords,
  onProfileUpdate,
}: ElevationSamplerEffectProps) {
  const elevationLibrary = useMapsLibrary('elevation');
  const lastFetchedKeyRef = useRef<string>('');
  const inFlightKeyRef = useRef<string>('');
  const onProfileUpdateRef = useRef(onProfileUpdate);
  onProfileUpdateRef.current = onProfileUpdate;
  const coordsRef = useRef(sampleCoords);
  coordsRef.current = sampleCoords;
  const labelRef = useRef(scopeLabel);
  labelRef.current = scopeLabel;

  useEffect(() => {
    if (!elevationLibrary) return;
    const coords = coordsRef.current;
    if (!coords.length) return;
    if (
      lastFetchedKeyRef.current === requestKey ||
      inFlightKeyRef.current === requestKey
    ) {
      return;
    }

    let cancelled = false;
    inFlightKeyRef.current = requestKey;
    const currentLabel = labelRef.current;

    onProfileUpdateRef.current({
      status: 'loading',
      scopeLabel: currentLabel,
      minMeters: null,
      meanMeters: null,
      maxMeters: null,
      resolutionMeters: null,
      samples: [],
    });

    const elevator = new elevationLibrary.ElevationService();
    const locations = coords.map((c) => ({ lat: c.lat, lng: c.lng }));

    void elevator
      .getElevationForLocations({ locations })
      .then(({ results }) => {
        if (cancelled) return;
        lastFetchedKeyRef.current = requestKey;
        inFlightKeyRef.current = '';

        if (!results || results.length === 0) {
          onProfileUpdateRef.current({
            status: 'error',
            scopeLabel: currentLabel,
            minMeters: null,
            meanMeters: null,
            maxMeters: null,
            resolutionMeters: null,
            samples: [],
            errorMessage: 'No elevation results returned for selected zone.',
          });
          return;
        }

        const samples: ElevationSamplePoint[] = results.map((r, idx) => ({
          lat: r.location ? r.location.lat() : coords[idx]?.lat ?? 0,
          lng: r.location ? r.location.lng() : coords[idx]?.lng ?? 0,
          elevation: r.elevation,
          resolution: r.resolution ?? 0,
          label: coords[idx]?.label ?? `Point ${idx + 1}`,
        }));

        const elevations = samples.map((s) => s.elevation);
        const minMeters = Math.min(...elevations);
        const maxMeters = Math.max(...elevations);
        const meanMeters =
          elevations.reduce((a, b) => a + b, 0) / elevations.length;
        const resolutionMeters =
          samples.reduce((a, b) => a + b.resolution, 0) / samples.length;

        onProfileUpdateRef.current({
          status: 'ready',
          scopeLabel: currentLabel,
          minMeters,
          meanMeters,
          maxMeters,
          resolutionMeters,
          samples,
        });
      })
      .catch(() => {
        if (cancelled) return;
        lastFetchedKeyRef.current = requestKey;
        inFlightKeyRef.current = '';
        onProfileUpdateRef.current({
          status: 'error',
          scopeLabel: currentLabel,
          minMeters: null,
          meanMeters: null,
          maxMeters: null,
          resolutionMeters: null,
          samples: [],
          errorMessage:
            'Elevation API query unavailable. Ensure Elevation API is enabled for this key.',
        });
      });

    return () => {
      cancelled = true;
      if (inFlightKeyRef.current === requestKey) {
        inFlightKeyRef.current = '';
      }
    };
  }, [elevationLibrary, requestKey]);

  return null;
}
