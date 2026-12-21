import React, { useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider, useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import { KeyRound, ExternalLink } from 'lucide-react';
import { SF_PROPERTIES } from './data/properties';
import type {
  CommuteResult,
  FilterState,
  LatLngPoint,
  NearbyAmenity,
  PropertyListing,
} from './types/realEstate';
import { SearchFilterBar } from './components/SearchFilterBar';
import { PropertyCardList } from './components/PropertyCardList';
import { ListingDetailPanel } from './components/ListingDetailPanel';
import { RealEstateMap } from './components/RealEstateMap';

const DEFAULT_FILTERS: FilterState = {
  maxPrice: null,
  minBeds: 0,
  propertyType: 'All',
};

const RealEstateExplorer: React.FC = () => {
  const map = useMap('main-map');
  const geometryLib = useMapsLibrary('geometry');
  const mapsLib = useMapsLibrary('maps');
  const coreLib = useMapsLibrary('core');

  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [drawnPolygon, setDrawnPolygon] = useState<LatLngPoint[] | null>(null);
  const [isDrawingMode, setIsDrawingMode] = useState<boolean>(false);
  const [mapType, setMapType] = useState<'roadmap' | 'satellite'>('roadmap');
  const [searchedLocationLabel, setSearchedLocationLabel] = useState<string | null>(null);

  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(
    SF_PROPERTIES[0]?.id ?? null
  );
  const [hoveredPropertyId, setHoveredPropertyId] = useState<string | null>(null);
  const [selectedAmenity, setSelectedAmenity] = useState<NearbyAmenity | null>(null);
  const [commuteResult, setCommuteResult] = useState<CommuteResult | null>(null);

  const leftColumnRef = useRef<HTMLElement>(null);

  const filteredProperties = useMemo(() => {
    const attributeFiltered = SF_PROPERTIES.filter((property) => {
      if (filters.maxPrice !== null && property.price > filters.maxPrice) {
        return false;
      }
      if (property.beds < filters.minBeds) {
        return false;
      }
      if (filters.propertyType !== 'All' && property.propertyType !== filters.propertyType) {
        return false;
      }
      return true;
    });

    if (!drawnPolygon || drawnPolygon.length < 3 || !geometryLib || !mapsLib || !coreLib) {
      return attributeFiltered;
    }

    const searchPoly = new mapsLib.Polygon({ paths: drawnPolygon });
    return attributeFiltered.filter((property) =>
      geometryLib.poly.containsLocation(
        new coreLib.LatLng(property.lat, property.lng),
        searchPoly
      )
    );
  }, [filters, drawnPolygon, geometryLib, mapsLib, coreLib]);

  // Keep selected property valid when filters or drawn polygon narrow results
  useEffect(() => {
    if (selectedPropertyId === null) return;
    const stillVisible = filteredProperties.some((p) => p.id === selectedPropertyId);
    if (!stillVisible) {
      setSelectedPropertyId(filteredProperties[0]?.id ?? null);
      setSelectedAmenity(null);
      setCommuteResult(null);
    }
  }, [filteredProperties, selectedPropertyId]);

  const selectedProperty = useMemo(
    () => filteredProperties.find((p) => p.id === selectedPropertyId) ?? null,
    [filteredProperties, selectedPropertyId]
  );

  const handleSelectProperty = (property: PropertyListing) => {
    setSelectedPropertyId(property.id);
    setSelectedAmenity(null);
    setCommuteResult(null);
    if (leftColumnRef.current) {
      leftColumnRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (map) {
      map.panTo({ lat: property.lat, lng: property.lng });
      const currentZoom = map.getZoom() ?? 13;
      if (currentZoom < 14) {
        map.setZoom(14);
      }
    }
  };

  const handleStartDrawing = () => {
    setIsDrawingMode((prev) => !prev);
  };

  const handlePolygonCompleted = (ring: LatLngPoint[]) => {
    setDrawnPolygon(ring);
    setIsDrawingMode(false);
  };

  const handleClearPolygon = () => {
    setDrawnPolygon(null);
    setIsDrawingMode(false);
  };

  const handleResetAll = () => {
    setFilters(DEFAULT_FILTERS);
    setDrawnPolygon(null);
    setIsDrawingMode(false);
    setSearchedLocationLabel(null);
    setSelectedAmenity(null);
    setCommuteResult(null);
    setSelectedPropertyId(SF_PROPERTIES[0]?.id ?? null);
    if (map) {
      map.setCenter({ lat: 37.7749, lng: -122.4194 });
      map.setZoom(13);
    }
  };

  return (
    <div className="app-shell">
      <SearchFilterBar
        filters={filters}
        onFiltersChange={setFilters}
        resultsCount={filteredProperties.length}
        hasDrawnPolygon={Boolean(drawnPolygon)}
        searchedLocationLabel={searchedLocationLabel}
        onLocationSelected={setSearchedLocationLabel}
        onResetAll={handleResetAll}
      />

      <main className="split-workspace">
        <section className="right-map-pane" aria-label="Interactive property map">
          <RealEstateMap
            properties={filteredProperties}
            selectedProperty={selectedProperty}
            hoveredPropertyId={hoveredPropertyId}
            mapType={mapType}
            isDrawingMode={isDrawingMode}
            hasDrawnPolygon={Boolean(drawnPolygon)}
            selectedAmenity={selectedAmenity}
            commuteResult={commuteResult}
            onSelectProperty={handleSelectProperty}
            onHoverProperty={setHoveredPropertyId}
            onToggleMapType={() =>
              setMapType((prev) => (prev === 'roadmap' ? 'satellite' : 'roadmap'))
            }
            onStartDrawing={handleStartDrawing}
            onClearPolygon={handleClearPolygon}
            onPolygonCompleted={handlePolygonCompleted}
          />
        </section>

        <aside ref={leftColumnRef} className="left-sidebar">
          {selectedProperty && (
            <ListingDetailPanel
              property={selectedProperty}
              selectedAmenityId={selectedAmenity?.id ?? null}
              onSelectAmenity={setSelectedAmenity}
              commuteResult={commuteResult}
              onCommuteResult={setCommuteResult}
              onClose={() => {
                setSelectedPropertyId(null);
                setSelectedAmenity(null);
                setCommuteResult(null);
              }}
            />
          )}

          <PropertyCardList
            properties={filteredProperties}
            selectedPropertyId={selectedPropertyId}
            hoveredPropertyId={hoveredPropertyId}
            hasDrawnPolygon={Boolean(drawnPolygon)}
            onSelectProperty={handleSelectProperty}
            onHoverProperty={setHoveredPropertyId}
            onResetFilters={handleResetAll}
          />
        </aside>
      </main>
    </div>
  );
};

const MissingApiKeyView: React.FC = () => (
  <div className="missing-key-shell">
    <div className="missing-key-card">
      <div className="missing-key-icon">
        <KeyRound size={24} />
      </div>
      <h1>Google Maps Platform API Key Required</h1>
      <p>
        Configure <code>VITE_GOOGLE_MAPS_API_KEY</code> in <code>.env.local</code> to launch
        the San Francisco Real Estate, Parcel &amp; Commute Explorer.
      </p>
      <ol className="missing-key-steps">
        <li>
          Copy <code>.env.example</code> to <code>.env.local</code>.
        </li>
        <li>
          Obtain a free, zero-billing Maps Demo Key or a Google Cloud API key with Maps JS,
          Places (New), Routes, and Geocoding enabled.
        </li>
        <li>
          Set <code>VITE_GOOGLE_MAPS_API_KEY=your_key</code> and restart the Vite server.
        </li>
      </ol>
      <a
        className="btn-primary missing-key-link"
        href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
        target="_blank"
        rel="noreferrer"
      >
        <span>Get Free Maps Demo Key</span>
        <ExternalLink size={14} />
      </a>
    </div>
  </div>
);

export function App() {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim() ?? '';
  const hasValidKey = Boolean(apiKey && apiKey !== 'your_google_maps_api_key_here');

  if (!hasValidKey) {
    return <MissingApiKeyView />;
  }

  return (
    <APIProvider
      apiKey={apiKey}
      language="en"
      region="US"
      libraries={['maps', 'marker', 'places', 'routes', 'streetView', 'geometry', 'geocoding']}
    >
      <RealEstateExplorer />
    </APIProvider>
  );
}

export default App;
