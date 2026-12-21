import { MapsLibraryLoader, MapsSetup, type LibraryName } from '@googlemaps/react';
import { MapsErrorBoundary } from './components/MapsErrorBoundary';
import { StoreLocatorWorkspace } from './components/StoreLocatorWorkspace';

const API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();

const MAPS_OPTIONS = {
  key: API_KEY,
  v: 'weekly',
  language: 'en',
  region: 'US',
  solutionChannel: 'gmp_git_agentsamples_v1.0.0',
} as const;

const LIBRARIES: LibraryName[] = [
  'core',
  'maps',
  'marker',
  'places',
  'routes',
  'geocoding',
  'geometry',
];

function WorkspaceLoadingFallback() {
  return (
    <div className="app-shell">
      <div className="app-loading-screen">
        <div className="loading-spinner" aria-hidden="true" />
        <p>Initializing Google Maps Platform libraries...</p>
      </div>
    </div>
  );
}

function MissingApiKeyScreen() {
  return (
    <div className="app-shell">
      <div className="maps-error-state" role="alert">
        <div className="maps-error-card">
          <h1>MetroPulse NYC — API Key Required</h1>
          <p className="maps-error-message">
            Set <code>VITE_GOOGLE_MAPS_API_KEY</code> in{' '}
            <code>.env.local</code> to load live NYC stores, kiosks, ATMs, and
            Routes API directions.
          </p>
          <ol className="missing-key-steps">
            <li>
              Generate a free zero-billing Maps Demo Key at{' '}
              <a
                href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
                target="_blank"
                rel="noreferrer"
              >
                mapsplatform.google.com/maps-demo-key
              </a>{' '}
              (or use a Google Cloud Console key).
            </li>
            <li>
              Copy <code>.env.example</code> to <code>.env.local</code> and
              paste your key.
            </li>
            <li>Restart the Vite server.</li>
          </ol>
        </div>
      </div>
    </div>
  );
}

export function App() {
  if (!API_KEY) {
    return <MissingApiKeyScreen />;
  }

  return (
    <>
      <MapsSetup options={MAPS_OPTIONS} />
      <MapsErrorBoundary>
        <MapsLibraryLoader
          libraries={LIBRARIES}
          fallback={<WorkspaceLoadingFallback />}
        >
          <StoreLocatorWorkspace />
        </MapsLibraryLoader>
      </MapsErrorBoundary>
    </>
  );
}

export default App;
