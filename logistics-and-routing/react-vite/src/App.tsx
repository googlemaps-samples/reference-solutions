import { MapsLibraryLoader, MapsSetup } from '@googlemaps/react';
import { buildMapsOptions, LIBRARIES } from './data/fleetData';
import { MapsErrorBoundary } from './components/MapsErrorBoundary';
import { TelematicsDashboard } from './components/TelematicsDashboard';
import { UnconfiguredShell } from './components/UnconfiguredShell';

const RAW_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();
const HAS_API_KEY =
  RAW_API_KEY.length > 0 && RAW_API_KEY !== 'your_google_maps_api_key_here';

const MAPS_OPTIONS = buildMapsOptions(RAW_API_KEY);

function DashboardLoadingFallback() {
  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="top-bar-brand">
          <div>
            <h1 className="brand-title">Dallas Fleet Telematics &amp; Dispatch</h1>
            <p className="brand-subtitle">Initializing Google Maps Platform libraries...</p>
          </div>
        </div>
      </header>
      <main className="workspace">
        <aside className="sidebar">
          <div className="panel-section">
            <p className="places-status-note">Loading Maps, Places, Routes, and Geometry SDKs...</p>
          </div>
        </aside>
        <section className="map-pane">
          <div data-testid="map-container" className="map-container map-container--loading">
            <div className="loading-pill">Loading Dallas Vector Map...</div>
          </div>
        </section>
      </main>
    </div>
  );
}

export function App() {
  if (!HAS_API_KEY) {
    return <UnconfiguredShell />;
  }

  return (
    <>
      <MapsSetup options={MAPS_OPTIONS} />
      <MapsErrorBoundary>
        <MapsLibraryLoader
          libraries={LIBRARIES}
          fallback={<DashboardLoadingFallback />}
        >
          <TelematicsDashboard />
        </MapsLibraryLoader>
      </MapsErrorBoundary>
    </>
  );
}

export default App;
