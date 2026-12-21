import { MapsLibraryLoader, MapsSetup } from '@googlemaps/react';
import type { APIOptions } from '@googlemaps/js-api-loader';
import { Compass, ExternalLink, KeyRound } from 'lucide-react';
import { REQUIRED_LIBRARIES } from './constants/london';
import { MapsErrorBoundary } from './components/MapsErrorBoundary';
import { NeighborhoodWorkspace } from './components/NeighborhoodWorkspace';

const rawApiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();
const hasValidApiKey =
  Boolean(rawApiKey) && rawApiKey !== 'your_google_maps_api_key_here';

const MAPS_OPTIONS: APIOptions = {
  key: rawApiKey,
  v: 'weekly',
  language: 'en-GB',
  region: 'GB',
  solutionChannel: 'gmp_git_agentsamples_v1.0.0',
};

function MissingApiKeyScreen() {
  return (
    <div className="setup-screen">
      <div className="setup-card">
        <div className="setup-card__badge">
          <KeyRound size={22} />
        </div>
        <h1>Configure Google Maps Platform API Key</h1>
        <p className="setup-card__lead">
          <strong>London Spot Mapper</strong> needs a Google Maps Platform API key
          with <strong>Maps JavaScript API</strong>, <strong>Places API (New)</strong>,
          and <strong>Geocoding API</strong> enabled.
        </p>
        <ol className="setup-steps">
          <li>
            Get a free zero-billing{' '}
            <a
              href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
              target="_blank"
              rel="noopener noreferrer"
            >
              Google Maps Demo Key <ExternalLink size={12} />
            </a>{' '}
            or create a key in Google Cloud Console.
          </li>
          <li>
            Create <code>.env.local</code> in the project root with:
            <pre className="setup-code">
              VITE_GOOGLE_MAPS_API_KEY=your_google_maps_api_key_here
            </pre>
          </li>
          <li>Restart the Vite dev or preview server to reload environment variables.</li>
        </ol>
      </div>
    </div>
  );
}

function MapsLoadingFallback() {
  return (
    <div className="loading-shell" role="status" aria-live="polite">
      <div className="loading-card">
        <Compass size={26} className="spin" />
        <h2>Loading Central London Map &amp; Places…</h2>
        <p>Initializing Maps JavaScript API, Places API (New), and Geocoding…</p>
      </div>
    </div>
  );
}

export function App() {
  if (!hasValidApiKey) {
    return <MissingApiKeyScreen />;
  }

  return (
    <>
      <MapsSetup options={MAPS_OPTIONS} />
      <MapsErrorBoundary>
        <MapsLibraryLoader
          libraries={REQUIRED_LIBRARIES}
          fallback={<MapsLoadingFallback />}
        >
          <NeighborhoodWorkspace />
        </MapsLibraryLoader>
      </MapsErrorBoundary>
    </>
  );
}

export default App;
