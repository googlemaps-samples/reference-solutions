import { MapsLibraryLoader, MapsSetup } from '@googlemaps/react';
import { HAS_API_KEY, LIBRARIES, MAPS_OPTIONS } from './constants/maps';
import { MapsErrorBoundary } from './components/MapsErrorBoundary';
import { MissingApiKeyBanner } from './components/MissingApiKeyBanner';
import { RouteWorkspace } from './components/RouteWorkspace';

export function App() {
  if (!HAS_API_KEY) {
    return <MissingApiKeyBanner />;
  }

  return (
    <>
      <MapsSetup options={MAPS_OPTIONS} />
      <MapsErrorBoundary>
        <MapsLibraryLoader
          libraries={LIBRARIES}
          fallback={
            <div className="workspace-loading" role="status">
              <div className="loading-spinner" aria-hidden="true" />
              <p>Loading Google Maps Platform &amp; Denver–Boulder corridors...</p>
            </div>
          }
        >
          <RouteWorkspace />
        </MapsLibraryLoader>
      </MapsErrorBoundary>
    </>
  );
}

export default App;
