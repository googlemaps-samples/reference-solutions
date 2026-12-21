import { useCallback, useMemo, useRef, useState } from 'react';
import { APIProvider, useMap } from '@vis.gl/react-google-maps';
import { Crosshair, MapPin, ShieldAlert, Wrench, Zap } from 'lucide-react';
import { DispatchMap } from './components/DispatchMap';
import { DispatchSidebar } from './components/DispatchSidebar';
import { PlaceAutocompleteControl } from './components/PlaceAutocompleteControl';
import { useDispatchRoute } from './hooks/useDispatchRoute';
import { useNearbyProviders } from './hooks/useNearbyProviders';
import { useReverseGeocode } from './hooks/useReverseGeocode';
import type {
  CategoryFilter,
  DispatchProvider,
  LatLngLiteral,
  RadiusKm,
} from './types/dispatch';
import { SEATTLE_CENTER } from './utils/dispatchHelpers';

function DispatchWorkspace() {
  const map = useMap();
  const [driverLocation, setDriverLocation] =
    useState<LatLngLiteral>(SEATTLE_CENTER);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [radiusKm, setRadiusKm] = useState<RadiusKm>(10);
  const [selectedProviderId, setSelectedProviderId] = useState<string | null>(
    null
  );

  const mapCenterRef = useRef<LatLngLiteral>(SEATTLE_CENTER);

  const { address: driverAddress, isGeocoding } =
    useReverseGeocode(driverLocation);
  const {
    providers: allProviders,
    isLoading: isLoadingProviders,
    error: providersError,
    etaNote,
    retry: retryProviders,
  } = useNearbyProviders(driverLocation, radiusKm);

  const visibleProviders = useMemo(() => {
    if (categoryFilter === 'all') {
      return allProviders;
    }
    return allProviders.filter((p) => p.category === categoryFilter);
  }, [allProviders, categoryFilter]);

  const selectedProvider = useMemo(() => {
    if (!selectedProviderId) {
      return null;
    }
    return (
      visibleProviders.find((p) => p.id === selectedProviderId) ?? null
    );
  }, [visibleProviders, selectedProviderId]);

  const { activeRoute, isRouting, routeError, retryRoute } = useDispatchRoute(
    driverLocation,
    selectedProvider
  );

  const handleDriverLocationChange = useCallback(
    (nextLocation: LatLngLiteral) => {
      setDriverLocation(nextLocation);
      setSelectedProviderId(null);
    },
    []
  );

  const handlePlaceSelected = useCallback(
    (place: {
      location: LatLngLiteral;
      address: string;
      viewport?: google.maps.LatLngBounds | null;
    }) => {
      setDriverLocation(place.location);
      setSelectedProviderId(null);
      if (map) {
        if (place.viewport) {
          map.fitBounds(place.viewport);
        } else {
          map.panTo(place.location);
          map.setZoom(13);
        }
      }
    },
    [map]
  );

  const handleUseMapCenter = useCallback(() => {
    const currentCenter = map ? map.getCenter() : null;
    const nextLocation: LatLngLiteral = currentCenter
      ? { lat: currentCenter.lat(), lng: currentCenter.lng() }
      : mapCenterRef.current;
    handleDriverLocationChange(nextLocation);
  }, [map, handleDriverLocationChange]);

  const handleSelectProvider = useCallback((provider: DispatchProvider) => {
    setSelectedProviderId(provider.id);
  }, []);

  const handleClearRoute = useCallback(() => {
    setSelectedProviderId(null);
  }, []);

  const handleMapCenterCapture = useCallback((center: LatLngLiteral) => {
    mapCenterRef.current = center;
  }, []);

  return (
    <div className="app-shell">
      <header className="top-header">
        <div className="brand-block">
          <div className="brand-icon" aria-hidden="true">
            <Zap size={18} />
          </div>
          <div className="brand-text">
            <h1 className="app-title">Seattle EV &amp; Roadside Dispatch</h1>
            <span className="app-subtitle">
              Live Fast-Charging &amp; Mechanic Locator
            </span>
          </div>
        </div>

        <div className="header-controls">
          <PlaceAutocompleteControl onPlaceSelected={handlePlaceSelected} />

          <div
            id="driver-address-badge"
            data-testid="driver-address-badge"
            className="driver-address-pill"
            title={driverAddress}
          >
            <MapPin size={14} className="pin-accent" />
            <span className="address-text">
              {isGeocoding ? 'Locating address...' : driverAddress}
            </span>
          </div>

          <button
            id="use-map-center-btn"
            data-testid="use-map-center-btn"
            type="button"
            className="header-action-btn"
            onClick={handleUseMapCenter}
            title="Move driver breakdown pin to current map center"
          >
            <Crosshair size={14} />
            Use Map Center
          </button>

          <div
            className="filter-pill-group"
            role="group"
            aria-label="Service category filter"
          >
            <button
              id="category-filter-all"
              data-testid="category-filter-all"
              type="button"
              className={`filter-pill ${categoryFilter === 'all' ? 'active' : ''}`}
              onClick={() => setCategoryFilter('all')}
            >
              All
            </button>
            <button
              id="category-filter-ev"
              data-testid="category-filter-ev"
              type="button"
              className={`filter-pill ${
                categoryFilter === 'ev_charging' ? 'active ev' : ''
              }`}
              onClick={() => setCategoryFilter('ev_charging')}
            >
              <Zap size={13} />
              EV Fast Charging
            </button>
            <button
              id="category-filter-repair"
              data-testid="category-filter-repair"
              type="button"
              className={`filter-pill ${
                categoryFilter === 'auto_repair' ? 'active repair' : ''
              }`}
              onClick={() => setCategoryFilter('auto_repair')}
            >
              <Wrench size={13} />
              Auto Repair
            </button>
          </div>

          <div
            id="radius-select"
            data-testid="radius-select"
            className="radius-pill-group"
            role="group"
            aria-label="Search radius"
          >
            {([5, 10, 15] as const).map((km) => (
              <button
                key={km}
                id={`radius-${km}km`}
                data-testid={`radius-${km}km`}
                type="button"
                className={`radius-pill ${radiusKm === km ? 'active' : ''}`}
                onClick={() => setRadiusKm(km)}
              >
                {km} km
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="split-workspace">
        <DispatchSidebar
          providers={visibleProviders}
          selectedProviderId={selectedProvider?.id ?? null}
          radiusKm={radiusKm}
          isLoadingProviders={isLoadingProviders}
          providersError={providersError}
          etaNote={etaNote}
          onRetryProviders={retryProviders}
          activeRoute={activeRoute}
          isRouting={isRouting}
          routeError={routeError}
          onRetryRoute={retryRoute}
          onSelectProvider={handleSelectProvider}
          onClearRoute={handleClearRoute}
        />

        <DispatchMap
          driverLocation={driverLocation}
          driverAddress={driverAddress}
          radiusKm={radiusKm}
          providers={visibleProviders}
          selectedProvider={selectedProvider}
          activeRoute={activeRoute}
          onDriverLocationChange={handleDriverLocationChange}
          onSelectProvider={handleSelectProvider}
          onMapCenterCapture={handleMapCenterCapture}
        />
      </main>
    </div>
  );
}

export default function App() {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();
  const [loadError, setLoadError] = useState<string | null>(null);

  const isKeyConfigured =
    apiKey.length > 0 && apiKey !== 'your_google_maps_api_key_here';

  if (!isKeyConfigured) {
    return (
      <div className="setup-fallback-shell">
        <div className="setup-card">
          <div className="setup-icon">
            <ShieldAlert size={26} />
          </div>
          <h1>Google Maps API Key Required</h1>
          <p>
            Set <code>VITE_GOOGLE_MAPS_API_KEY</code> inside{' '}
            <code>.env.local</code> to load the interactive Seattle EV &amp;
            Roadside Dispatch map, Places API (New), Routes API, and Geocoding.
          </p>
          <a
            href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
            target="_blank"
            rel="noopener noreferrer"
            className="setup-cta"
          >
            Get a Free Maps Demo Key
          </a>
        </div>
      </div>
    );
  }

  return (
    <APIProvider
      apiKey={apiKey}
      language="en"
      region="US"
      onError={() => {
        setLoadError(
          'Google Maps JavaScript API failed to initialize. Verify your API key and enabled APIs.'
        );
      }}
    >
      {loadError ? (
        <div className="setup-fallback-shell">
          <div className="setup-card">
            <div className="setup-icon">
              <ShieldAlert size={26} />
            </div>
            <h1>Map Initialization Error</h1>
            <p>{loadError}</p>
          </div>
        </div>
      ) : (
        <DispatchWorkspace />
      )}
    </APIProvider>
  );
}
