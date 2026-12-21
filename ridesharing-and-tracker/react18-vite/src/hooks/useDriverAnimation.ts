import { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import type { ComputedRouteInfo, SimulationPhase } from '../types/rideshare';

interface SegmentTable {
  points: google.maps.LatLngLiteral[];
  cumulativeMeters: number[];
  totalMeters: number;
}

function haversineMeters(a: google.maps.LatLngLiteral, b: google.maps.LatLngLiteral): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function buildSegmentTable(
  path: google.maps.LatLngLiteral[],
  geometryLib: google.maps.GeometryLibrary | null,
): SegmentTable {
  if (path.length === 0) {
    return { points: [], cumulativeMeters: [], totalMeters: 0 };
  }
  const cumulativeMeters: number[] = [0];
  let total = 0;
  for (let i = 1; i < path.length; i += 1) {
    const segLen = geometryLib?.spherical?.computeDistanceBetween
      ? geometryLib.spherical.computeDistanceBetween(path[i - 1], path[i])
      : haversineMeters(path[i - 1], path[i]);
    total += segLen;
    cumulativeMeters.push(total);
  }
  return { points: path, cumulativeMeters, totalMeters: total };
}

function sampleAlongTable(
  table: SegmentTable,
  fraction: number,
  geometryLib: google.maps.GeometryLibrary | null,
): { position: google.maps.LatLngLiteral; heading: number } {
  const { points, cumulativeMeters, totalMeters } = table;
  if (points.length === 0) {
    return { position: { lat: 34.0328, lng: -118.3669 }, heading: 0 };
  }
  if (points.length === 1 || totalMeters <= 0) {
    return { position: points[0], heading: 0 };
  }

  const clamped = Math.max(0, Math.min(1, fraction));
  const targetDist = clamped * totalMeters;

  let idx = 0;
  while (idx < cumulativeMeters.length - 2 && cumulativeMeters[idx + 1] < targetDist) {
    idx += 1;
  }

  const startDist = cumulativeMeters[idx];
  const endDist = cumulativeMeters[idx + 1];
  const segDist = Math.max(0.001, endDist - startDist);
  const localT = Math.max(0, Math.min(1, (targetDist - startDist) / segDist));

  const p1 = points[idx];
  const p2 = points[idx + 1];

  let position: google.maps.LatLngLiteral;
  if (geometryLib?.spherical?.interpolate) {
    const interp = geometryLib.spherical.interpolate(p1, p2, localT);
    position = { lat: interp.lat(), lng: interp.lng() };
  } else {
    position = {
      lat: p1.lat + (p2.lat - p1.lat) * localT,
      lng: p1.lng + (p2.lng - p1.lng) * localT,
    };
  }

  const heading = geometryLib?.spherical?.computeHeading
    ? geometryLib.spherical.computeHeading(p1, p2)
    : 0;

  return { position, heading };
}

export interface DriverTelemetry {
  position: google.maps.LatLngLiteral | null;
  heading: number;
  phase: SimulationPhase;
  isPlaying: boolean;
  remainingEtaSeconds: number;
  remainingDistanceMeters: number;
  progressPercent: number;
}

export function useDriverAnimation(
  approachRoute: ComputedRouteInfo | null,
  tripRoute: ComputedRouteInfo | null,
  dispatchToken: number,
) {
  const geometryLib = useMapsLibrary('geometry');
  const [telemetry, setTelemetry] = useState<DriverTelemetry>({
    position: null,
    heading: 0,
    phase: 'idle',
    isPlaying: false,
    remainingEtaSeconds: 0,
    remainingDistanceMeters: 0,
    progressPercent: 0,
  });

  const phaseRef = useRef<SimulationPhase>('idle');
  const playingRef = useRef<boolean>(false);
  const progressRef = useRef<number>(0); // 0..1 within current phase
  const lastFrameTimeRef = useRef<number | null>(null);
  const lastEmitTimeRef = useRef<number>(0);

  const approachTableRef = useRef<SegmentTable>({ points: [], cumulativeMeters: [], totalMeters: 0 });
  const tripTableRef = useRef<SegmentTable>({ points: [], cumulativeMeters: [], totalMeters: 0 });

  useEffect(() => {
    approachTableRef.current = buildSegmentTable(approachRoute?.path ?? [], geometryLib);
  }, [approachRoute, geometryLib]);

  useEffect(() => {
    tripTableRef.current = buildSegmentTable(tripRoute?.path ?? [], geometryLib);
  }, [tripRoute, geometryLib]);

  // Reset and start simulation whenever a new dispatchToken arrives
  useEffect(() => {
    if (!approachRoute || !tripRoute || dispatchToken === 0) {
      phaseRef.current = 'idle';
      playingRef.current = false;
      progressRef.current = 0;
      lastFrameTimeRef.current = null;
      setTelemetry({
        position: null,
        heading: 0,
        phase: 'idle',
        isPlaying: false,
        remainingEtaSeconds: 0,
        remainingDistanceMeters: 0,
        progressPercent: 0,
      });
      return;
    }

    phaseRef.current = 'to_pickup';
    playingRef.current = true;
    progressRef.current = 0;
    lastFrameTimeRef.current = null;

    const initialSample = sampleAlongTable(
      buildSegmentTable(approachRoute.path, geometryLib),
      0,
      geometryLib,
    );

    setTelemetry({
      position: initialSample.position,
      heading: initialSample.heading,
      phase: 'to_pickup',
      isPlaying: true,
      remainingEtaSeconds: approachRoute.durationSeconds,
      remainingDistanceMeters: approachRoute.distanceMeters,
      progressPercent: 0,
    });
  }, [dispatchToken, approachRoute, tripRoute, geometryLib]);

  useEffect(() => {
    if (!approachRoute || !tripRoute || dispatchToken === 0) return;

    let rafId = 0;

    const step = (now: number) => {
      rafId = window.requestAnimationFrame(step);

      if (!playingRef.current || phaseRef.current === 'idle' || phaseRef.current === 'arrived') {
        lastFrameTimeRef.current = now;
        return;
      }

      const prev = lastFrameTimeRef.current ?? now;
      const dtSeconds = Math.min(0.25, Math.max(0, (now - prev) / 1000));
      lastFrameTimeRef.current = now;

      if (phaseRef.current === 'to_pickup') {
        // Complete pickup approach in ~12-18s of visual time
        const simDuration = Math.max(10, Math.min(18, approachRoute.durationSeconds / 24));
        progressRef.current = Math.min(1, progressRef.current + dtSeconds / simDuration);

        if (progressRef.current >= 1) {
          phaseRef.current = 'on_trip';
          progressRef.current = 0;
        }
      } else if (phaseRef.current === 'on_trip') {
        // Complete main trip in ~28-40s of visual time
        const simDuration = Math.max(24, Math.min(40, tripRoute.durationSeconds / 40));
        progressRef.current = Math.min(1, progressRef.current + dtSeconds / simDuration);

        if (progressRef.current >= 1) {
          phaseRef.current = 'arrived';
          playingRef.current = false;
          progressRef.current = 1;
        }
      }

      if (now - lastEmitTimeRef.current < 45 && phaseRef.current !== 'arrived') {
        return;
      }
      lastEmitTimeRef.current = now;

      const activePhase = phaseRef.current;
      const activeTable =
        activePhase === 'to_pickup' ? approachTableRef.current : tripTableRef.current;
      const activeRoute = activePhase === 'to_pickup' ? approachRoute : tripRoute;
      const frac = activePhase === 'arrived' ? 1 : progressRef.current;

      const sampled = sampleAlongTable(activeTable, frac, geometryLib);
      const remainingFraction = Math.max(0, 1 - frac);

      setTelemetry({
        position: sampled.position,
        heading: sampled.heading,
        phase: activePhase,
        isPlaying: playingRef.current,
        remainingEtaSeconds: Math.round(activeRoute.durationSeconds * remainingFraction),
        remainingDistanceMeters: Math.round(activeRoute.distanceMeters * remainingFraction),
        progressPercent: Math.round(frac * 100),
      });
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [approachRoute, tripRoute, dispatchToken, geometryLib]);

  const togglePlayPause = useCallback(() => {
    if (phaseRef.current === 'idle' || phaseRef.current === 'arrived') {
      return;
    }
    playingRef.current = !playingRef.current;
    lastFrameTimeRef.current = null;
    setTelemetry((prev) => ({
      ...prev,
      isPlaying: playingRef.current,
    }));
  }, []);

  return {
    telemetry,
    togglePlayPause,
  };
}
