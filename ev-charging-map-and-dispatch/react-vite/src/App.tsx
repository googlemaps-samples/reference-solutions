import { MapsLibraryLoader, MapsSetup } from '@googlemaps/react';
import { ATTRIBUTION_ID, LIBRARIES } from './constants/mapsConfig';
import { MapsErrorBoundary } from './components/MapsErrorBoundary';
import { DispatchWorkspace } from './components/DispatchWorkspace';

const API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();

const MAPS_OPTIONS = {
  key: API_KEY,
  v: 'weekly',
  solutionChannel: ATTRIBUTION_ID,
};

export function App() {
  if (!API_KEY) {
    return (
      <div className="missing-key-screen" role="alert">
        <div className="missing-key-card">
          <h1>Seattle EV &amp; Roadside Dispatch</h1>
          <p>
            No Google Maps API key was found in{' '}
            <code>VITE_GOOGLE_MAPS_API_KEY</code>.
          </p>
          <ol>
            <li>
              Get a free, no-billing-card{' '}
              <a
                href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
                target="_blank"
                rel="noopener noreferrer"
              >
                Maps Demo Key
              </a>{' '}
              or use a Google Cloud key with Maps JavaScript API, Places API
              (New), Routes API, and Geocoding API enabled.
            </li>
            <li>
              Copy <code>.env.example</code> to <code>.env.local</code> and set{' '}
              <code>VITE_GOOGLE_MAPS_API_KEY</code>.
            </li>
            <li>Restart the Vite dev or preview server.</li>
          </ol>
        </div>
      </div>
    );
  }

  return (
    <>
      <MapsSetup options={MAPS_OPTIONS} />
      <MapsErrorBoundary>
        <MapsLibraryLoader
          libraries={LIBRARIES}
          fallback={
            <div className="loading-screen" role="status">
              <div className="loading-spinner" aria-hidden="true" />
              <span>Loading Seattle Dispatch Map &amp; Services...</span>
            </div>
          }
        >
          <DispatchWorkspace />
        </MapsLibraryLoader>
      </MapsErrorBoundary>
    </>
  );
}

export default App;
