import { useCallback, useState } from 'react';
import { MapsLibraryLoader, MapsSetup } from '@googlemaps/react';
import { MapsErrorBoundary } from './components/MapsErrorBoundary';
import { MAP_LIBRARIES, MapWorkspace } from './components/MapWorkspace';

const API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();

const MAPS_OPTIONS = {
  key: API_KEY,
  v: 'weekly',
  language: 'en',
  region: 'US',
  solutionChannel: 'gmp_git_agentsamples_v1.0.0',
};

const HAS_VALID_KEY =
  API_KEY.length > 0 && API_KEY !== 'your_google_maps_api_key_here';

export function App() {
  const [headerTelemetry, setHeaderTelemetry] = useState({
    activeZoneCount: 3,
    isVerifiedEligible: true,
    activeZoneName: 'Downtown Congress Ave District' as string | null,
    routeSummaryLabel: 'Computing route...',
  });

  const handleHeaderTelemetryChange = useCallback(
    (telemetry: {
      activeZoneCount: number;
      isVerifiedEligible: boolean;
      activeZoneName: string | null;
      routeSummaryLabel: string;
    }) => {
      setHeaderTelemetry(telemetry);
    },
    [],
  );

  return (
    <div className="app-shell">
      {HAS_VALID_KEY && <MapsSetup options={MAPS_OPTIONS} />}

      <header className="app-header">
        <div className="header-brand">
          <div className="brand-mark" aria-hidden="true">
            GF
          </div>
          <div className="brand-text">
            <h1 className="app-title">
              Field Workforce Geofenced Attendance &amp; Site Audit Router
            </h1>
          </div>
        </div>

        <div className="header-pills">
          <span className="header-pill header-pill--district">
            Austin District · TX
          </span>
          <span className="header-pill header-pill--zones">
            {headerTelemetry.activeZoneCount} Active Geofences
          </span>
          <span
            className={`header-pill ${
              headerTelemetry.isVerifiedEligible
                ? 'header-pill--verified'
                : 'header-pill--locked'
            }`}
          >
            {headerTelemetry.isVerifiedEligible
              ? 'Clock-In Eligible'
              : 'Outside Geofence'}
          </span>
          <span className="header-pill header-pill--route">
            {headerTelemetry.routeSummaryLabel}
          </span>
        </div>
      </header>

      {!HAS_VALID_KEY ? (
        <main className="missing-key-screen">
          <div className="missing-key-card">
            <h2>Google Maps Platform API Key Required</h2>
            <p>
              Set <code>VITE_GOOGLE_MAPS_API_KEY</code> in{' '}
              <code>.env.local</code> to initialize the interactive Austin
              geofencing map, Places Text Search, Routes optimization, and
              reverse geocoding.
            </p>
            <ol>
              <li>
                Get a free prototyping key at{' '}
                <a
                  href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
                  target="_blank"
                  rel="noreferrer"
                >
                  Google Maps Demo Key
                </a>{' '}
                (no credit card required).
              </li>
              <li>
                Copy <code>.env.example</code> to <code>.env.local</code> and
                set <code>VITE_GOOGLE_MAPS_API_KEY</code>.
              </li>
              <li>Restart the Vite dev or preview server.</li>
            </ol>
          </div>
        </main>
      ) : (
        <MapsErrorBoundary>
          <MapsLibraryLoader
            libraries={MAP_LIBRARIES}
            fallback={
              <div className="map-loading-fallback">
                <div className="spinner" aria-hidden="true" />
                <span>
                  Loading Google Maps Platform libraries (maps, marker, places,
                  routes, geocoding, geometry)...
                </span>
              </div>
            }
          >
            <MapWorkspace
              onHeaderTelemetryChange={handleHeaderTelemetryChange}
            />
          </MapsLibraryLoader>
        </MapsErrorBoundary>
      )}
    </div>
  );
}

export default App;
