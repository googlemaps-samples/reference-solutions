import React, { useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import type { OriginLocation, TravelModeKey, ViewMode } from './types/storefront';
import { DEFAULT_CLINIC_CENTER, useClinicVenue } from './hooks/useClinicVenue';
import { useDirectionsRoute } from './hooks/useDirectionsRoute';
import { ClinicHeader } from './components/ClinicHeader';
import { VenueDetailsPanel } from './components/VenueDetailsPanel';
import { DEFAULT_ORIGIN, DirectionsPlanner } from './components/DirectionsPlanner';
import { BookingForm } from './components/BookingForm';
import { StorefrontMapPane } from './components/StorefrontMapPane';

const MAPS_LIBRARIES = [
  'core',
  'maps',
  'marker',
  'places',
  'routes',
  'streetView',
  'geometry',
] as const;

const StorefrontWorkspace: React.FC<{ hasApiKey: boolean }> = ({ hasApiKey }) => {
  const [origin, setOrigin] = useState<OriginLocation>(DEFAULT_ORIGIN);
  const [travelMode, setTravelMode] = useState<TravelModeKey>('DRIVING');
  const [showCoverage, setShowCoverage] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<ViewMode>('map');

  const {
    venue,
    isLoading: isLoadingVenue,
    error: venueError,
    retry: retryVenue,
  } = useClinicVenue();

  const clinicLocation = venue?.location ?? DEFAULT_CLINIC_CENTER;
  const clinicName = venue?.displayName ?? '450 Sutter Dental';

  const {
    routeSummary,
    isComputing: isComputingRoute,
    error: routeError,
    retry: retryRoute,
  } = useDirectionsRoute({
    origin: origin.location,
    destination: clinicLocation,
    travelMode,
  });

  return (
    <div className="app-shell">
      <ClinicHeader
        venue={venue}
        isLoadingVenue={isLoadingVenue}
        showCoverage={showCoverage}
        onToggleCoverage={() => setShowCoverage((prev) => !prev)}
        viewMode={viewMode}
        onChangeViewMode={setViewMode}
      />

      <main className="workspace-split">
        <aside className="sidebar-column">
          <VenueDetailsPanel
            venue={venue}
            isLoading={isLoadingVenue}
            error={venueError}
            onRetry={retryVenue}
            hasApiKey={hasApiKey}
          />

          <DirectionsPlanner
            origin={origin}
            clinicLocation={clinicLocation}
            clinicName={clinicName}
            travelMode={travelMode}
            routeSummary={routeSummary}
            isComputingRoute={isComputingRoute}
            routeError={routeError}
            onRetryRoute={retryRoute}
            onOriginChange={setOrigin}
            onTravelModeChange={setTravelMode}
            hasApiKey={hasApiKey}
          />

          <BookingForm
            clinicName={clinicName}
            clinicLocation={clinicLocation}
            origin={origin}
          />
        </aside>

        <StorefrontMapPane
          venue={venue}
          clinicLocation={clinicLocation}
          origin={origin}
          travelMode={travelMode}
          routeSummary={routeSummary}
          showCoverage={showCoverage}
          viewMode={viewMode}
          hasApiKey={hasApiKey}
        />
      </main>
    </div>
  );
};

export function App() {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();
  const hasApiKey =
    apiKey.length > 0 && apiKey !== 'your_google_maps_api_key_here';

  if (!hasApiKey) {
    return <StorefrontWorkspace hasApiKey={false} />;
  }

  return (
    <APIProvider
      apiKey={apiKey}
      version="weekly"
      libraries={[...MAPS_LIBRARIES]}
      language="en"
      region="US"
    >
      <StorefrontWorkspace hasApiKey={true} />
    </APIProvider>
  );
}

export default App;
