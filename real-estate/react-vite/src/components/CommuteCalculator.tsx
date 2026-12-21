import { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@googlemaps/react';
import { Car, TrainFront, Navigation, Loader2 } from 'lucide-react';
import {
  ATTRIBUTION_IDS,
  INITIAL_CENTER,
  WORKPLACE_PRESETS,
} from '../constants/maps';
import type {
  CommuteLegResult,
  CommuteSummary,
  LatLngPoint,
} from '../types/realEstate';

interface CommuteCalculatorProps {
  propertyId: string;
  propertyLat: number;
  propertyLng: number;
  onCommuteComputed: (summary: CommuteSummary | null) => void;
}

function formatDurationSeconds(seconds: number): string {
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) {
    return `${mins} min`;
  }
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem === 0 ? `${hrs} hr` : `${hrs} hr ${rem} min`;
}

function formatDistanceMeters(meters: number): string {
  const miles = meters / 1609.344;
  if (miles >= 0.2) {
    return `${miles.toFixed(1)} mi`;
  }
  return `${Math.round(meters)} m`;
}

export function CommuteCalculator({
  propertyId,
  propertyLat,
  propertyLng,
  onCommuteComputed,
}: CommuteCalculatorProps) {
  const { Place } = useMapsLibrary('places');
  const { Route, RouteMatrix } = useMapsLibrary('routes');
  const { Geocoder } = useMapsLibrary('geocoding');

  const [workplaceInput, setWorkplaceInput] = useState<string>(
    WORKPLACE_PRESETS[0].query,
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [commute, setCommute] = useState<CommuteSummary | null>(null);
  const [hasRequestedOnce, setHasRequestedOnce] = useState<boolean>(false);

  const onCommuteComputedRef = useRef(onCommuteComputed);
  onCommuteComputedRef.current = onCommuteComputed;
  const activeRequestIdRef = useRef<number>(0);

  const computeLegWithFallback = useCallback(
    async (
      origin: google.maps.LatLngLiteral,
      destination: google.maps.LatLngLiteral,
      travelMode: 'DRIVING' | 'TRANSIT',
    ): Promise<{ leg: CommuteLegResult; path: LatLngPoint[] }> => {
      let path: LatLngPoint[] = [];

      // Try RouteMatrix.computeRouteMatrix first as primary Route Matrix API
      try {
        const matrixReq: google.maps.routes.ComputeRouteMatrixRequest = {
          origins: [origin],
          destinations: [destination],
          travelMode,
          fields: [
            'condition',
            'distanceMeters',
            'durationMillis',
            'localizedValues',
            ...(travelMode === 'TRANSIT' ? ['travelAdvisory'] : []),
          ],
          internalUsageAttributionIds: ATTRIBUTION_IDS,
          ...(travelMode === 'DRIVING'
            ? { routingPreference: 'TRAFFIC_AWARE' }
            : {}),
        };

        const { matrix } = await RouteMatrix.computeRouteMatrix(matrixReq);
        const item = matrix?.rows?.[0]?.items?.[0];

        if (item && item.condition === 'ROUTE_EXISTS') {
          const durationSec =
            typeof item.durationMillis === 'number'
              ? item.durationMillis / 1000
              : null;
          const distMeters =
            typeof item.distanceMeters === 'number'
              ? item.distanceMeters
              : null;

          // Fetch driving polyline path for visual map overlay
          if (travelMode === 'DRIVING') {
            try {
              const { routes } = await Route.computeRoutes({
                origin,
                destination,
                travelMode: 'DRIVING',
                routingPreference: 'TRAFFIC_AWARE',
                fields: ['path'],
                internalUsageAttributionIds: ATTRIBUTION_IDS,
              });
              const routePath = routes?.[0]?.path;
              if (routePath && routePath.length > 0) {
                path = routePath.map((pt) => ({
                  lat: pt.lat,
                  lng: pt.lng,
                }));
              }
            } catch {
              // Polyline preview is optional enhancement
            }
          }

          return {
            leg: {
              durationText:
                item.localizedValues?.duration ??
                (durationSec !== null
                  ? formatDurationSeconds(durationSec)
                  : 'N/A'),
              durationSeconds: durationSec,
              distanceText:
                item.localizedValues?.distance ??
                (distMeters !== null ? formatDistanceMeters(distMeters) : ''),
              distanceMeters: distMeters,
              status: 'ok',
              note: item.localizedValues?.transitFare
                ? `Fare: ${item.localizedValues.transitFare}`
                : undefined,
            },
            path,
          };
        }

        if (item && item.condition === 'ROUTE_NOT_FOUND') {
          return {
            leg: {
              durationText: 'No route found',
              durationSeconds: null,
              distanceText: '—',
              distanceMeters: null,
              status: 'not_found',
            },
            path: [],
          };
        }
      } catch {
        // Fallback to Route.computeRoutes (e.g., Demo Key excludes RouteMatrix)
      }

      // Fallback via Route.computeRoutes
      try {
        const { routes } = await Route.computeRoutes({
          origin,
          destination,
          travelMode,
          fields:
            travelMode === 'DRIVING'
              ? ['durationMillis', 'distanceMeters', 'localizedValues', 'path']
              : ['durationMillis', 'distanceMeters', 'localizedValues'],
          internalUsageAttributionIds: ATTRIBUTION_IDS,
          ...(travelMode === 'DRIVING'
            ? { routingPreference: 'TRAFFIC_AWARE' }
            : {}),
        });

        const primaryRoute = routes?.[0];
        if (!primaryRoute) {
          return {
            leg: {
              durationText: 'Unavailable',
              durationSeconds: null,
              distanceText: '—',
              distanceMeters: null,
              status: 'not_found',
            },
            path: [],
          };
        }

        const durationSec =
          typeof primaryRoute.durationMillis === 'number'
            ? primaryRoute.durationMillis / 1000
            : null;
        const distMeters =
          typeof primaryRoute.distanceMeters === 'number'
            ? primaryRoute.distanceMeters
            : null;

        if (travelMode === 'DRIVING' && primaryRoute.path) {
          path = primaryRoute.path.map((pt) => ({
            lat: pt.lat,
            lng: pt.lng,
          }));
        }

        return {
          leg: {
            durationText:
              primaryRoute.localizedValues?.duration ??
              (durationSec !== null
                ? formatDurationSeconds(durationSec)
                : 'N/A'),
            durationSeconds: durationSec,
            distanceText:
              primaryRoute.localizedValues?.distance ??
              (distMeters !== null ? formatDistanceMeters(distMeters) : ''),
            distanceMeters: distMeters,
            status: 'ok',
            note: primaryRoute.localizedValues?.transitFare
              ? `Fare: ${primaryRoute.localizedValues.transitFare}`
              : undefined,
          },
          path,
        };
      } catch (routeErr) {
        return {
          leg: {
            durationText: 'Error',
            durationSeconds: null,
            distanceText: '—',
            distanceMeters: null,
            status: 'error',
            note:
              routeErr instanceof Error
                ? routeErr.message
                : 'Route calculation failed',
          },
          path: [],
        };
      }
    },
    [Route, RouteMatrix],
  );

  const runCalculation = useCallback(
    async (queryToResolve: string) => {
      const trimmed = queryToResolve.trim();
      if (!trimmed) {
        setErrorMessage('Enter a San Francisco workplace or destination.');
        return;
      }

      const reqId = ++activeRequestIdRef.current;
      setHasRequestedOnce(true);
      setLoading(true);
      setErrorMessage(null);

      try {
        let destLoc: google.maps.LatLngLiteral | null = null;
        let destName = trimmed;
        let destAddress = trimmed;

        try {
          const { places } = await Place.searchByText({
            textQuery: trimmed,
            fields: ['id', 'displayName', 'formattedAddress', 'location'],
            locationBias: { center: INITIAL_CENTER, radius: 30000 },
            maxResultCount: 1,
            internalUsageAttributionIds: ATTRIBUTION_IDS,
          });
          const best = places?.[0];
          if (best?.location) {
            destLoc = { lat: best.location.lat(), lng: best.location.lng() };
            destName = best.displayName ?? trimmed;
            destAddress = best.formattedAddress ?? trimmed;
          }
        } catch {
          // Fallback to Geocoder if Place.searchByText fails
        }

        if (!destLoc) {
          const geocoder = new Geocoder();
          const geoResp = await geocoder.geocode({
            address: trimmed,
            componentRestrictions: { country: 'US' },
          });
          const first = geoResp.results?.[0];
          if (first?.geometry?.location) {
            destLoc = {
              lat: first.geometry.location.lat(),
              lng: first.geometry.location.lng(),
            };
            destAddress = first.formatted_address ?? trimmed;
          }
        }

        if (reqId !== activeRequestIdRef.current) return;

        if (!destLoc) {
          setErrorMessage(
            `Could not locate "${trimmed}". Try a full San Francisco address or landmark.`,
          );
          setLoading(false);
          return;
        }

        const origin = { lat: propertyLat, lng: propertyLng };
        const [drivingRes, transitRes] = await Promise.all([
          computeLegWithFallback(origin, destLoc, 'DRIVING'),
          computeLegWithFallback(origin, destLoc, 'TRANSIT'),
        ]);

        if (reqId !== activeRequestIdRef.current) return;

        const summary: CommuteSummary = {
          workplaceName: destName,
          workplaceAddress: destAddress,
          workplaceLocation: destLoc,
          driving: drivingRes.leg,
          transit: transitRes.leg,
          routePath: drivingRes.path,
        };

        setCommute(summary);
        onCommuteComputedRef.current(summary);
      } catch (err) {
        if (reqId !== activeRequestIdRef.current) return;
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to calculate commute.',
        );
      } finally {
        if (reqId === activeRequestIdRef.current) {
          setLoading(false);
        }
      }
    },
    [Geocoder, Place, computeLegWithFallback, propertyLat, propertyLng],
  );

  // Recalculate automatically when switching properties after initial calculation
  useEffect(() => {
    if (!hasRequestedOnce) {
      setCommute(null);
      onCommuteComputedRef.current(null);
      return;
    }
    void runCalculation(workplaceInput);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propertyId, propertyLat, propertyLng]);

  return (
    <section
      data-testid="commute-calculator-panel"
      className="detail-section commute-section"
    >
      <div className="detail-section-head">
        <h4>
          <Navigation size={14} /> Workplace Commute Calculator
        </h4>
        <span className="section-meta">Routes API Matrix</span>
      </div>

      <form
        className="commute-form"
        onSubmit={(e) => {
          e.preventDefault();
          void runCalculation(workplaceInput);
        }}
      >
        <input
          data-testid="workplace-input"
          type="text"
          className="commute-input"
          value={workplaceInput}
          onChange={(e) => setWorkplaceInput(e.target.value)}
          placeholder="Enter workplace address or landmark..."
          aria-label="Workplace destination"
        />
        <button
          data-testid="calculate-commute-btn"
          type="submit"
          className="btn-primary btn-commute"
          disabled={loading}
        >
          {loading ? (
            <>
              <Loader2 size={14} className="spin" /> Computing...
            </>
          ) : (
            'Calculate'
          )}
        </button>
      </form>

      <div className="commute-presets">
        {WORKPLACE_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            className="preset-chip"
            onClick={() => {
              setWorkplaceInput(preset.query);
              void runCalculation(preset.query);
            }}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {errorMessage && (
        <div className="panel-error-state" role="alert">
          {errorMessage}
        </div>
      )}

      <div className="commute-results-grid">
        <div className="commute-eta-card">
          <div className="commute-eta-label">
            <Car size={14} /> Driving (Traffic-Aware)
          </div>
          <div data-testid="commute-drive-eta" className="commute-eta-value">
            {commute ? commute.driving.durationText : '—'}
          </div>
          <div className="commute-eta-sub">
            {commute?.driving.distanceText || 'Enter destination & calculate'}
          </div>
        </div>

        <div className="commute-eta-card">
          <div className="commute-eta-label">
            <TrainFront size={14} /> Public Transit
          </div>
          <div data-testid="commute-transit-eta" className="commute-eta-value">
            {commute ? commute.transit.durationText : '—'}
          </div>
          <div className="commute-eta-sub">
            {commute
              ? [commute.transit.distanceText, commute.transit.note]
                  .filter(Boolean)
                  .join(' · ') || 'Muni / BART / Caltrain'
              : 'Muni / BART / Caltrain'}
          </div>
        </div>
      </div>

      {commute && (
        <p className="commute-destination-note">
          Destination: <strong>{commute.workplaceName}</strong>
        </p>
      )}
    </section>
  );
}
