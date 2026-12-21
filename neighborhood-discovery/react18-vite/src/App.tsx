import { useCallback, useMemo, useState } from 'react';
import { APIProvider, useMapsLibrary } from '@vis.gl/react-google-maps';
import { CircleDot, Compass, GitCompare, KeyRound, MapPinned } from 'lucide-react';
import { ComparisonPanel } from './components/ComparisonPanel';
import { DirectorySidebar } from './components/DirectorySidebar';
import { NeighborhoodMap } from './components/NeighborhoodMap';
import { PlaceAutocompleteBox } from './components/PlaceAutocompleteBox';
import { PlaceDetailsDrawer } from './components/PlaceDetailsDrawer';
import {
  INITIAL_PRESET,
  LONDON_NEIGHBORHOOD_PRESETS,
  MAX_COMPARISON_PLACES,
} from './constants/neighborhoods';
import { useNeighborhoodDiscovery } from './hooks/useNeighborhoodDiscovery';
import type {
  CommunitySpot,
  CorePlaceCategory,
  DiscoveredPlace,
  LatLngPoint,
  PlaceCategory,
  ReverseGeocodeInfo,
} from './types/places';

const GOOGLE_MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();
const HAS_VALID_CONFIGURED_KEY =
  GOOGLE_MAPS_API_KEY.length > 0 &&
  GOOGLE_MAPS_API_KEY !== 'your_google_maps_api_key_here';

function MissingApiKeyScreen() {
  return (
    <div className="missing-key-shell">
      <div className="missing-key-card">
        <div className="missing-key-badge">
          <KeyRound size={18} />
          <span>Configuration Required</span>
        </div>
        <h1>London Spot Mapper</h1>
        <p>
          Set <code>VITE_GOOGLE_MAPS_API_KEY</code> in <code>.env.local</code> to activate the
          interactive 2D vector map, Places API (New) discovery, and Geocoding services.
        </p>
        <ol className="missing-key-steps">
          <li>
            Get a free, zero-billing{' '}
            <a
              href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
              target="_blank"
              rel="noopener noreferrer"
            >
              Google Maps Demo Key
            </a>{' '}
            (or use a Google Cloud key with Maps JS API, Places API (New), and Geocoding API
            enabled).
          </li>
          <li>
            Copy <code>.env.example</code> to <code>.env.local</code> and paste your key into{' '}
            <code>VITE_GOOGLE_MAPS_API_KEY</code>.
          </li>
          <li>Restart the Vite server to load the environment variable.</li>
        </ol>
      </div>
    </div>
  );
}

function NeighborhoodDiscoveryWorkspace() {
  const geocodingLibrary = useMapsLibrary('geocoding');

  const [selectedPresetId, setSelectedPresetId] = useState<string>(INITIAL_PRESET.id);
  const [activeNeighborhoodLabel, setActiveNeighborhoodLabel] = useState<string>(
    INITIAL_PRESET.name,
  );
  const [searchCenter, setSearchCenter] = useState<LatLngPoint>(INITIAL_PRESET.center);
  const [targetZoom, setTargetZoom] = useState<number>(INITIAL_PRESET.zoom);
  const [cameraRequestNonce, setCameraRequestNonce] = useState<number>(0);

  const [selectedCategory, setSelectedCategory] = useState<PlaceCategory>('all');
  const [showRadiusCircle, setShowRadiusCircle] = useState<boolean>(true);

  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [comparisonIds, setComparisonIds] = useState<string[]>([]);
  const [isComparisonOpen, setIsComparisonOpen] = useState<boolean>(false);

  const [reverseGeocodeInfo, setReverseGeocodeInfo] = useState<ReverseGeocodeInfo | null>(null);
  const [isReverseGeocoding, setIsReverseGeocoding] = useState<boolean>(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const [communitySpots, setCommunitySpots] = useState<CommunitySpot[]>([]);
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null);

  const {
    places,
    isLoading,
    isLoadingDetails,
    error,
    searchModeLabel,
    loadPlaceDetails,
    runTextSearch,
    retryNearbySearch,
  } = useNeighborhoodDiscovery(searchCenter);

  const allPlacesCountByCategory = useMemo<Record<PlaceCategory, number>>(() => {
    const counts: Record<PlaceCategory, number> = {
      all: places.length,
      restaurant: 0,
      cafe: 0,
      museum: 0,
      park: 0,
    };
    for (const place of places) {
      counts[place.category] += 1;
    }
    return counts;
  }, [places]);

  const filteredPlaces = useMemo(() => {
    if (selectedCategory === 'all') return places;
    return places.filter((place) => place.category === selectedCategory);
  }, [places, selectedCategory]);

  const selectedPlace = useMemo(
    () => places.find((place) => place.id === selectedPlaceId) ?? null,
    [places, selectedPlaceId],
  );

  const comparisonPlaces = useMemo(
    () =>
      comparisonIds
        .map((id) => places.find((place) => place.id === id))
        .filter((item): item is DiscoveredPlace => Boolean(item)),
    [comparisonIds, places],
  );

  const selectedCommunitySpot = useMemo(
    () => communitySpots.find((spot) => spot.id === selectedSpotId) ?? null,
    [communitySpots, selectedSpotId],
  );

  const handlePresetChange = (presetId: string) => {
    setSelectedPresetId(presetId);
    const preset = LONDON_NEIGHBORHOOD_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    setActiveNeighborhoodLabel(preset.name);
    setSearchCenter(preset.center);
    setTargetZoom(preset.zoom);
    setCameraRequestNonce((n) => n + 1);
    setSelectedPlaceId(null);
    setSelectedSpotId(null);
    setReverseGeocodeInfo(null);
    setStatusNotice(null);
  };

  const handleAutocompleteOrGeocodeSelect = useCallback(
    (payload: {
      label: string;
      address: string;
      location: LatLngPoint;
      viewport?: google.maps.LatLngBounds | null;
    }) => {
      setSelectedPresetId('custom');
      setActiveNeighborhoodLabel(payload.label || payload.address);
      setSearchCenter(payload.location);
      setTargetZoom(14);
      setCameraRequestNonce((n) => n + 1);
      setSelectedPlaceId(null);
      setSelectedSpotId(null);
      setReverseGeocodeInfo(null);
      setStatusNotice(null);
    },
    [],
  );

  const handleSelectPlace = useCallback(
    (place: DiscoveredPlace) => {
      setReverseGeocodeInfo(null);
      setSelectedSpotId(null);
      setSelectedPlaceId(place.id);
      void loadPlaceDetails(place.id);
    },
    [loadPlaceDetails],
  );

  const handleToggleCompare = useCallback(
    (place: DiscoveredPlace) => {
      setComparisonIds((prev) => {
        if (prev.includes(place.id)) {
          return prev.filter((id) => id !== place.id);
        }
        if (prev.length >= MAX_COMPARISON_PLACES) {
          return prev;
        }
        setIsComparisonOpen(true);
        void loadPlaceDetails(place.id);
        return [...prev, place.id];
      });
    },
    [loadPlaceDetails],
  );

  const handleMapClick = useCallback(
    async (latLng: LatLngPoint) => {
      setSelectedPlaceId(null);
      setSelectedSpotId(null);
      setStatusNotice(null);
      setIsReverseGeocoding(true);

      if (!geocodingLibrary) {
        setReverseGeocodeInfo({
          location: latLng,
          formattedAddress: `${latLng.lat.toFixed(5)}, ${latLng.lng.toFixed(5)}`,
        });
        setIsReverseGeocoding(false);
        return;
      }

      try {
        const geocoder = new geocodingLibrary.Geocoder();
        const { results } = await geocoder.geocode({ location: latLng });
        const top = results[0];
        const neighborhoodComponent = top?.address_components?.find(
          (comp) =>
            comp.types.includes('neighborhood') ||
            comp.types.includes('sublocality') ||
            comp.types.includes('postal_town'),
        );

        setReverseGeocodeInfo({
          location: latLng,
          formattedAddress:
            top?.formatted_address ?? `${latLng.lat.toFixed(5)}, ${latLng.lng.toFixed(5)}`,
          placeId: top?.place_id,
          neighborhood: neighborhoodComponent?.long_name,
        });
      } catch (err: unknown) {
        setStatusNotice(
          err instanceof Error
            ? `Reverse geocoding error: ${err.message}`
            : 'Unable to reverse-geocode clicked coordinates.',
        );
        setReverseGeocodeInfo({
          location: latLng,
          formattedAddress: `${latLng.lat.toFixed(5)}, ${latLng.lng.toFixed(5)}`,
        });
      } finally {
        setIsReverseGeocoding(false);
      }
    },
    [geocodingLibrary],
  );

  const handleSaveCommunitySpot = useCallback(
    (formData: { name: string; note: string; category: CorePlaceCategory }) => {
      if (!reverseGeocodeInfo) return;
      const newSpot: CommunitySpot = {
        id: `spot-${Date.now()}`,
        name: formData.name,
        note: formData.note,
        category: formData.category,
        address: reverseGeocodeInfo.formattedAddress,
        placeId: reverseGeocodeInfo.placeId,
        location: reverseGeocodeInfo.location,
        createdAt: new Date().toISOString(),
      };
      setCommunitySpots((prev) => [newSpot, ...prev]);
      setReverseGeocodeInfo(null);
      setSelectedSpotId(newSpot.id);
    },
    [reverseGeocodeInfo],
  );

  const handleSelectCommunitySpot = useCallback((spot: CommunitySpot) => {
    setSelectedPlaceId(null);
    setReverseGeocodeInfo(null);
    setSelectedSpotId(spot.id);
  }, []);

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand-block">
          <div className="brand-icon">
            <Compass size={20} />
          </div>
          <div>
            <h1 className="brand-title">London Spot Mapper</h1>
            <p className="brand-subtitle">Hyperlocal Directory & Community Pinboard</p>
          </div>
        </div>

        <PlaceAutocompleteBox
          center={searchCenter}
          onSelectLocation={handleAutocompleteOrGeocodeSelect}
          onGeocodeError={(msg) => setStatusNotice(msg)}
        />

        <div className="header-actions">
          <label className="preset-select-label">
            <span className="sr-only">Central London Neighborhood Preset</span>
            <select
              id="neighborhood-preset-select"
              className="preset-select"
              value={selectedPresetId}
              onChange={(e) => handlePresetChange(e.target.value)}
              aria-label="Select Central London neighborhood preset"
            >
              {LONDON_NEIGHBORHOOD_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.name}
                </option>
              ))}
              {selectedPresetId === 'custom' && (
                <option value="custom">Custom: {activeNeighborhoodLabel}</option>
              )}
            </select>
          </label>

          <button
            type="button"
            id="radius-toggle-circle"
            className={`btn-header-toggle ${showRadiusCircle ? 'active' : ''}`}
            onClick={() => setShowRadiusCircle((prev) => !prev)}
            title="Toggle 5 km search radius ring"
          >
            <CircleDot size={15} />
            <span>5 km Ring</span>
          </button>

          <button
            type="button"
            id="toggle-comparison-button"
            className={`btn-header-toggle ${isComparisonOpen ? 'active' : ''}`}
            onClick={() => setIsComparisonOpen((prev) => !prev)}
          >
            <GitCompare size={15} />
            <span>Compare ({comparisonPlaces.length})</span>
          </button>
        </div>
      </header>

      {statusNotice && (
        <div className="top-notice-banner" role="status">
          <span>{statusNotice}</span>
          <button type="button" onClick={() => setStatusNotice(null)} aria-label="Dismiss notice">
            Dismiss
          </button>
        </div>
      )}

      <main className="workspace-split">
        <DirectorySidebar
          activeNeighborhoodLabel={activeNeighborhoodLabel}
          searchModeLabel={searchModeLabel}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
          places={filteredPlaces}
          allPlacesCountByCategory={allPlacesCountByCategory}
          selectedPlaceId={selectedPlaceId}
          comparisonIds={comparisonIds}
          communitySpots={communitySpots}
          selectedSpotId={selectedSpotId}
          isLoading={isLoading}
          error={error}
          onSelectPlace={handleSelectPlace}
          onToggleCompare={handleToggleCompare}
          onSelectCommunitySpot={handleSelectCommunitySpot}
          onRunTextSearch={(q) => void runTextSearch(q, selectedCategory)}
          onResetNearby={retryNearbySearch}
        />

        <div className="map-stage">
          <div className="map-viewport-container">
            <NeighborhoodMap
              searchCenter={searchCenter}
              cameraRequestNonce={cameraRequestNonce}
              targetZoom={targetZoom}
              places={filteredPlaces}
              selectedPlaceId={selectedPlaceId}
              comparisonIds={comparisonIds}
              showRadiusCircle={showRadiusCircle}
              reverseGeocodeInfo={reverseGeocodeInfo}
              communitySpots={communitySpots}
              selectedSpotId={selectedSpotId}
              onSelectPlace={handleSelectPlace}
              onSelectCommunitySpot={handleSelectCommunitySpot}
              onMapClick={(coords) => void handleMapClick(coords)}
            />

            <div className="map-click-hint">
              <MapPinned size={14} />
              <span>Click anywhere on the map to reverse-geocode & pin a community spot</span>
            </div>

            <PlaceDetailsDrawer
              selectedPlace={selectedPlace}
              isLoadingDetails={isLoadingDetails}
              isCompared={selectedPlace ? comparisonIds.includes(selectedPlace.id) : false}
              canAddToCompare={comparisonIds.length < MAX_COMPARISON_PLACES}
              reverseGeocodeInfo={reverseGeocodeInfo}
              isReverseGeocoding={isReverseGeocoding}
              selectedCommunitySpot={selectedCommunitySpot}
              onClosePlace={() => setSelectedPlaceId(null)}
              onCloseReverseGeocode={() => setReverseGeocodeInfo(null)}
              onCloseCommunitySpot={() => setSelectedSpotId(null)}
              onToggleCompare={handleToggleCompare}
              onSaveCommunitySpot={handleSaveCommunitySpot}
            />
          </div>

          <ComparisonPanel
            isOpen={isComparisonOpen}
            places={comparisonPlaces}
            onClose={() => setIsComparisonOpen(false)}
            onRemovePlace={(id) => setComparisonIds((prev) => prev.filter((item) => item !== id))}
            onSelectPlace={handleSelectPlace}
          />
        </div>
      </main>
    </div>
  );
}

export default function App() {
  if (!HAS_VALID_CONFIGURED_KEY) {
    return <MissingApiKeyScreen />;
  }

  return (
    <APIProvider
      apiKey={GOOGLE_MAPS_API_KEY}
      language="en"
      region="GB"
      libraries={['places', 'marker', 'geocoding', 'core']}
    >
      <NeighborhoodDiscoveryWorkspace />
    </APIProvider>
  );
}
