import React, { useState } from 'react';
import { Car, TrainFront, Navigation, Loader2 } from 'lucide-react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import type { CommuteResult, ModeCommuteResult, PropertyListing } from '../types/realEstate';

interface CommuteCalculatorPanelProps {
  property: PropertyListing;
  commuteResult: CommuteResult | null;
  onCommuteResult: (result: CommuteResult | null) => void;
}

const WORKPLACE_PRESETS = [
  'Salesforce Tower, San Francisco, CA',
  'Ferry Building, San Francisco, CA',
  'UCSF Parnassus, San Francisco, CA',
];

function formatDuration(durationMillis: number | null | undefined): string {
  if (!durationMillis || !Number.isFinite(durationMillis)) return 'N/A';
  const totalMinutes = Math.max(1, Math.round(durationMillis / 60000));
  if (totalMinutes < 60) {
    return `${totalMinutes} min${totalMinutes === 1 ? '' : 's'}`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours} hr ${mins} min` : `${hours} hr`;
}

function formatDistanceMiles(distanceMeters: number | undefined): string {
  if (!distanceMeters || !Number.isFinite(distanceMeters)) return '';
  const miles = distanceMeters / 1609.344;
  return `${miles.toFixed(1)} mi`;
}

export const CommuteCalculatorPanel: React.FC<CommuteCalculatorPanelProps> = ({
  property,
  commuteResult,
  onCommuteResult,
}) => {
  const placesLib = useMapsLibrary('places');
  const routesLib = useMapsLibrary('routes');
  const geocodingLib = useMapsLibrary('geocoding');
  const coreLib = useMapsLibrary('core');

  const [workplaceQuery, setWorkplaceQuery] = useState<string>(
    'Salesforce Tower, San Francisco, CA'
  );
  const [calculating, setCalculating] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const resolveWorkplace = async (query: string) => {
    if (placesLib) {
      const { places } = await placesLib.Place.searchByText({
        textQuery: query,
        fields: ['id', 'displayName', 'formattedAddress', 'location'],
        locationBias: {
          center: { lat: 37.7749, lng: -122.4194 },
          radius: 30000,
        },
        maxResultCount: 1,
        region: 'us',
        language: 'en-US',
      });

      if (places.length > 0 && places[0].location) {
        return {
          name: places[0].displayName ?? query,
          address: places[0].formattedAddress ?? query,
          location: {
            lat: places[0].location.lat(),
            lng: places[0].location.lng(),
          },
        };
      }
    }

    if (geocodingLib) {
      const geocoder = new geocodingLib.Geocoder();
      const { results } = await geocoder.geocode({ address: query });
      if (results.length > 0 && results[0].geometry?.location) {
        const loc = results[0].geometry.location;
        return {
          name: query,
          address: results[0].formatted_address ?? query,
          location: { lat: loc.lat(), lng: loc.lng() },
        };
      }
    }

    throw new Error('Could not find that workplace destination. Try a San Francisco address.');
  };

  const computeModeViaMatrixOrRoute = async (
    origin: google.maps.LatLngLiteral,
    destination: google.maps.LatLngLiteral,
    mode: 'DRIVING' | 'TRANSIT'
  ): Promise<ModeCommuteResult | null> => {
    if (!routesLib || !coreLib) return null;

    // Primary: Routes API RouteMatrix.computeRouteMatrix
    if (typeof routesLib.RouteMatrix?.computeRouteMatrix === 'function') {
      try {
        const matrixReq: google.maps.routes.ComputeRouteMatrixRequest = {
          origins: [origin],
          destinations: [destination],
          travelMode: mode,
          ...(mode === 'DRIVING' ? { routingPreference: 'TRAFFIC_AWARE' } : {}),
          units: coreLib.UnitSystem.IMPERIAL,
          fields: ['distanceMeters', 'durationMillis', 'condition', 'localizedValues'],
          internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
        };

        const { matrix } = await routesLib.RouteMatrix.computeRouteMatrix(matrixReq);
        const item = matrix.rows[0]?.items[0];

        if (item && item.condition === 'ROUTE_EXISTS') {
          const durationMillis = item.durationMillis ?? 0;
          const distanceMeters = item.distanceMeters ?? 0;
          return {
            durationText: item.localizedValues?.duration ?? formatDuration(durationMillis),
            durationSeconds: Math.round(durationMillis / 1000),
            distanceText:
              item.localizedValues?.distance ?? formatDistanceMiles(distanceMeters),
            distanceMeters,
          };
        }
      } catch {
        // Fallback below to Route.computeRoutes (e.g., if using a Maps Demo Key which excludes RouteMatrix)
      }
    }

    // Fallback: Route.computeRoutes
    const { routes } = await routesLib.Route.computeRoutes({
      origin,
      destination,
      travelMode: mode,
      ...(mode === 'DRIVING' ? { routingPreference: 'TRAFFIC_AWARE' } : {}),
      units: coreLib.UnitSystem.IMPERIAL,
      fields: ['distanceMeters', 'durationMillis', 'localizedValues'],
      internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
    });

    const route = routes?.[0];
    if (!route) return null;
    const durationMillis = route.durationMillis ?? 0;
    const distanceMeters = route.distanceMeters ?? 0;

    return {
      durationText: route.localizedValues?.duration ?? formatDuration(durationMillis),
      durationSeconds: Math.round(durationMillis / 1000),
      distanceText:
        route.localizedValues?.distance ?? formatDistanceMiles(distanceMeters),
      distanceMeters,
    };
  };

  const handleCalculate = async (overrideQuery?: string) => {
    const query = (overrideQuery ?? workplaceQuery).trim();
    if (!query) {
      setErrorMsg('Enter a workplace address or landmark.');
      return;
    }
    if (!routesLib || !coreLib) {
      setErrorMsg('Routes library is still loading. Please try again.');
      return;
    }

    setCalculating(true);
    setErrorMsg(null);

    try {
      const workplace = await resolveWorkplace(query);
      const origin = { lat: property.lat, lng: property.lng };
      const destination = workplace.location;

      const [driveResult, transitResult, polylineRoute] = await Promise.all([
        computeModeViaMatrixOrRoute(origin, destination, 'DRIVING'),
        computeModeViaMatrixOrRoute(origin, destination, 'TRANSIT'),
        routesLib.Route.computeRoutes({
          origin,
          destination,
          travelMode: 'DRIVING',
          routingPreference: 'TRAFFIC_AWARE',
          fields: ['path'],
          internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0'],
        }).catch(() => ({ routes: [] })),
      ]);

      const pathPoints =
        polylineRoute.routes?.[0]?.path?.map((pt: google.maps.LatLngAltitude) => ({
          lat: pt.lat,
          lng: pt.lng,
        })) ?? [];

      onCommuteResult({
        workplaceName: workplace.name,
        workplaceAddress: workplace.address,
        workplaceLocation: workplace.location,
        drive: driveResult,
        transit: transitResult,
        drivePath: pathPoints,
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to compute commute right now.';
      setErrorMsg(msg);
      onCommuteResult(null);
    } finally {
      setCalculating(false);
    }
  };

  return (
    <div
      id="commute-calculator-panel"
      data-testid="commute-calculator-panel"
      className="detail-card"
    >
      <div className="detail-card-header">
        <div className="detail-card-title-row">
          <Navigation size={15} />
          <h3>Commute Time Calculator</h3>
        </div>
        <span className="detail-chip">Routes API</span>
      </div>

      <p className="commute-subtitle">
        Live traffic-aware driving and public transit ETAs from{' '}
        <strong>{property.address}</strong>
      </p>

      <div className="workplace-presets" aria-label="Quick workplace destinations">
        {WORKPLACE_PRESETS.map((preset) => {
          const shortLabel = preset.split(',')[0];
          return (
            <button
              key={preset}
              type="button"
              className="preset-chip"
              onClick={() => {
                setWorkplaceQuery(preset);
                void handleCalculate(preset);
              }}
            >
              {shortLabel}
            </button>
          );
        })}
      </div>

      <form
        className="commute-form"
        onSubmit={(e) => {
          e.preventDefault();
          void handleCalculate();
        }}
      >
        <label className="sr-only" htmlFor="workplace-input">
          Workplace Address
        </label>
        <input
          id="workplace-input"
          data-testid="workplace-input"
          type="text"
          className="workplace-input"
          placeholder="Enter workplace address (e.g. 1 Market St, SF)"
          value={workplaceQuery}
          onChange={(e) => setWorkplaceQuery(e.target.value)}
        />
        <button
          id="calculate-commute-btn"
          data-testid="calculate-commute-btn"
          type="submit"
          className="btn-primary"
          disabled={calculating}
        >
          {calculating ? (
            <>
              <Loader2 size={14} className="spin" />
              <span>Calculating…</span>
            </>
          ) : (
            <span>Calculate</span>
          )}
        </button>
      </form>

      {errorMsg && <div className="commute-error">{errorMsg}</div>}

      <div className="commute-results-grid">
        <div className="commute-eta-card">
          <div className="commute-mode-label">
            <Car size={15} />
            <span>Driving (Traffic-Aware)</span>
          </div>
          <div
            id="commute-drive-eta"
            data-testid="commute-drive-eta"
            className="commute-eta-value"
          >
            {commuteResult?.drive
              ? `${commuteResult.drive.durationText}${
                  commuteResult.drive.distanceText
                    ? ` · ${commuteResult.drive.distanceText}`
                    : ''
                }`
              : 'Enter workplace & calculate'}
          </div>
        </div>

        <div className="commute-eta-card">
          <div className="commute-mode-label">
            <TrainFront size={15} />
            <span>Public Transit</span>
          </div>
          <div
            id="commute-transit-eta"
            data-testid="commute-transit-eta"
            className="commute-eta-value"
          >
            {commuteResult?.transit
              ? `${commuteResult.transit.durationText}${
                  commuteResult.transit.distanceText
                    ? ` · ${commuteResult.transit.distanceText}`
                    : ''
                }`
              : 'Enter workplace & calculate'}
          </div>
        </div>
      </div>

      {commuteResult && (
        <div className="commute-destination-note">
          Destination: <strong>{commuteResult.workplaceName}</strong>
        </div>
      )}
    </div>
  );
};
