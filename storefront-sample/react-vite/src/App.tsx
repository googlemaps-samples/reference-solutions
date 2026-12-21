import { MapsLibraryLoader, MapsSetup } from '@googlemaps/react';
import { ExternalLink, KeyRound } from 'lucide-react';
import { BookingFormCard } from './components/BookingFormCard';
import { DirectionsPlannerCard } from './components/DirectionsPlannerCard';
import { HeaderBar } from './components/HeaderBar';
import { MapsErrorBoundary } from './components/MapsErrorBoundary';
import { StorefrontWorkspace } from './components/StorefrontWorkspace';
import { VenueDetailsCard } from './components/VenueDetailsCard';
import { REQUIRED_LIBRARIES, SEED_ORIGIN } from './constants';

const API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();
const HAS_VALID_API_KEY = Boolean(
  API_KEY && API_KEY !== 'your_google_maps_api_key_here',
);

const MAPS_OPTIONS = {
  key: API_KEY,
  v: 'weekly' as const,
  language: 'en',
  region: 'US',
  solutionChannel: 'gmp_git_agentsamples_v1.0.0',
};

const NOOP = () => {};

function MapLoadingShell() {
  return (
    <div className="app-shell">
      <HeaderBar
        clinic={null}
        showCoverageOverlay
        onToggleCoverageOverlay={NOOP}
        viewportMode="map"
        onChangeViewportMode={NOOP}
        onToggleStreetView={NOOP}
        mapsReady={false}
      />
      <main className="workspace-split">
        <aside className="sidebar-scroll">
          <VenueDetailsCard
            clinic={null}
            loading
            error={null}
            hasApiKey
          />
          <DirectionsPlannerCard
            origin={{
              label: SEED_ORIGIN.label,
              formattedAddress: SEED_ORIGIN.formattedAddress,
              location: { ...SEED_ORIGIN.location },
            }}
            onSelectOrigin={NOOP}
            travelMode="DRIVING"
            onSelectTravelMode={NOOP}
            routeState={null}
            routeLoading
            routeError={null}
            straightLineMeters={null}
            clinicName="450 Sutter Dental"
            mapsReady={false}
          />
          <BookingFormCard
            clinicName="450 Sutter Dental"
            clinicAddress="450 Sutter St, San Francisco, CA"
            withinHomeVisitZone={null}
          />
        </aside>
        <section className="stage-pane">
          <div className="map-pane map-loading-state" data-testid="map-container">
            <div className="map-placeholder-card">
              <div className="spinner-ring" aria-hidden="true" />
              <h2>Loading Google Maps Platform...</h2>
              <p>Initializing interactive map, Places API (New), and Routes API.</p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

function MissingKeyShell() {
  return (
    <div className="app-shell">
      <HeaderBar
        clinic={null}
        showCoverageOverlay
        onToggleCoverageOverlay={NOOP}
        viewportMode="map"
        onChangeViewportMode={NOOP}
        onToggleStreetView={NOOP}
        mapsReady={false}
      />
      <main className="workspace-split">
        <aside className="sidebar-scroll">
          <VenueDetailsCard
            clinic={null}
            loading={false}
            error={null}
            hasApiKey={false}
          />
          <DirectionsPlannerCard
            origin={{
              label: SEED_ORIGIN.label,
              formattedAddress: SEED_ORIGIN.formattedAddress,
              location: { ...SEED_ORIGIN.location },
            }}
            onSelectOrigin={NOOP}
            travelMode="DRIVING"
            onSelectTravelMode={NOOP}
            routeState={null}
            routeLoading={false}
            routeError={null}
            straightLineMeters={null}
            clinicName="450 Sutter Dental"
            mapsReady={false}
          />
          <BookingFormCard
            clinicName="450 Sutter Dental"
            clinicAddress="450 Sutter St, San Francisco, CA"
            withinHomeVisitZone={null}
          />
        </aside>
        <section className="stage-pane">
          <div className="map-pane map-missing-key-state" data-testid="map-container">
            <div className="map-placeholder-card">
              <KeyRound size={28} className="placeholder-icon" />
              <h2>Google Maps API Key Required</h2>
              <p>
                Create <code>.env.local</code> in this project root and set{' '}
                <code>VITE_GOOGLE_MAPS_API_KEY</code> to render the interactive map,
                Street View entrance preview, live clinic reviews, and route planner.
              </p>
              <a
                href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary"
              >
                <span>Get Free Maps Demo Key</span>
                <ExternalLink size={14} />
              </a>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

export function App() {
  if (!HAS_VALID_API_KEY) {
    return <MissingKeyShell />;
  }

  return (
    <>
      <MapsSetup options={MAPS_OPTIONS} />
      <MapsErrorBoundary>
        <MapsLibraryLoader
          libraries={REQUIRED_LIBRARIES}
          fallback={<MapLoadingShell />}
        >
          <StorefrontWorkspace />
        </MapsLibraryLoader>
      </MapsErrorBoundary>
    </>
  );
}

export default App;
