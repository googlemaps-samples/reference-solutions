import { MapsLibraryLoader, MapsSetup } from '@googlemaps/react';
import { Mountain } from 'lucide-react';
import { MapsErrorBoundary } from './components/MapsErrorBoundary';
import { TrailExplorerView } from './components/TrailExplorerView';
import { REQUIRED_LIBRARIES } from './data/trailData';

const API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();
const HAS_API_KEY = Boolean(API_KEY && API_KEY !== 'your_google_maps_api_key_here');

const MAPS_OPTIONS = {
  key: API_KEY,
  v: 'weekly' as const,
  solutionChannel: 'gmp_git_agentsamples_v1.0.0',
};

function MissingApiKeyView() {
  return (
    <div className="trail-explorer-app" data-testid="trail-explorer-app">
      <header className="explorer-header">
        <div className="brand-group">
          <div className="brand-icon" aria-hidden="true">
            <Mountain size={18} />
          </div>
          <div className="brand-text">
            <h1>Lake Tahoe 3D Trail Explorer</h1>
            <div className="brand-subtitle">
              <span className="trail-dot" aria-hidden="true" />
              <span>Emerald Bay &amp; Rubicon Ridge · 3D Terrain</span>
            </div>
          </div>
        </div>
      </header>
      <div className="map-status-banner" data-testid="map-3d-container">
        <div className="status-box">
          <h2>Google Maps API Key Required</h2>
          <p>
            Configure <code>VITE_GOOGLE_MAPS_API_KEY</code> in <code>.env.local</code> to load
            Photorealistic 3D Maps, Places API (New), and Elevation API data.
          </p>
          <p>
            Need a quick prototyping key with zero billing setup?{' '}
            <a
              className="viewpoint-link"
              href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
              target="_blank"
              rel="noopener noreferrer"
            >
              Get a free Maps Demo Key
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}

export function App() {
  if (!HAS_API_KEY) {
    return <MissingApiKeyView />;
  }

  return (
    <>
      <MapsSetup options={MAPS_OPTIONS} />
      <MapsErrorBoundary>
        <MapsLibraryLoader
          libraries={REQUIRED_LIBRARIES}
          fallback={
            <div className="trail-explorer-app" data-testid="trail-explorer-app">
              <div className="map-status-banner">
                <div className="status-box">
                  <h2>Loading Lake Tahoe 3D Terrain…</h2>
                  <p>
                    Initializing Photorealistic 3D Maps, Places API (New), and Elevation Service.
                  </p>
                </div>
              </div>
            </div>
          }
        >
          <TrailExplorerView />
        </MapsLibraryLoader>
      </MapsErrorBoundary>
    </>
  );
}

export default App;
