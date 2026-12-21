import { MapsLibraryLoader, MapsSetup } from '@googlemaps/react';
import {
  HAS_VALID_API_KEY,
  MAPS_LIBRARIES,
  MAPS_OPTIONS,
} from './constants/maps';
import { MapsErrorBoundary } from './components/MapsErrorBoundary';
import { RealEstateExplorer } from './components/RealEstateExplorer';

function MissingApiKeyView() {
  return (
    <div className="missing-key-shell">
      <div className="missing-key-card">
        <h1>BayEstate — San Francisco Real Estate Explorer</h1>
        <p>
          Configure <code>VITE_GOOGLE_MAPS_API_KEY</code> in{' '}
          <code>.env.local</code> to activate the interactive vector Google Map,
          cadastral parcel outlines, Terra Draw area filter, Street View
          neighborhood preview, Places API (New) discovery, and Routes API
          commute calculator.
        </p>
        <ol className="missing-key-steps">
          <li>
            Copy <code>.env.example</code> to <code>.env.local</code>.
          </li>
          <li>
            Obtain a free Maps Demo Key (no credit card required) at{' '}
            <a
              href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
              target="_blank"
              rel="noreferrer"
            >
              mapsplatform.google.com/maps-demo-key
            </a>
            , or create a key in Google Cloud Console.
          </li>
          <li>
            Paste your key into <code>VITE_GOOGLE_MAPS_API_KEY</code> and
            restart the dev/preview server.
          </li>
        </ol>
      </div>
    </div>
  );
}

export function App() {
  if (!HAS_VALID_API_KEY) {
    return <MissingApiKeyView />;
  }

  return (
    <>
      <MapsSetup options={MAPS_OPTIONS} />
      <MapsErrorBoundary>
        <MapsLibraryLoader
          libraries={MAPS_LIBRARIES}
          fallback={
            <div className="maps-loading-shell" role="status">
              <div className="maps-loading-spinner" />
              <span>Loading Google Maps Platform...</span>
            </div>
          }
        >
          <RealEstateExplorer />
        </MapsLibraryLoader>
      </MapsErrorBoundary>
    </>
  );
}

export default App;
