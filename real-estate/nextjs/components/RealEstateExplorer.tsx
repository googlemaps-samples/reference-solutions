'use client';

import { useCallback, useMemo, useState } from 'react';
import {
  MapsLibraryLoader,
  useMapsLibraries,
  type LibraryName,
} from '@googlemaps/react';
import { SF_LISTINGS } from '@/data/listings';
import type {
  CommuteResult,
  LatLngLiteral,
  PlaceSearchResult,
  PropertyListing,
  PropertyType,
} from '@/types/real-estate';
import { ListingDetailPanel } from './ListingDetailPanel';
import { MapPane } from './MapPane';
import { MapsErrorBoundary } from './MapsErrorBoundary';
import { PropertyList } from './PropertyList';
import { TopFilterBar } from './TopFilterBar';

const LIBRARIES: LibraryName[] = [
  'maps',
  'marker',
  'places',
  'routes',
  'streetView',
  'geometry',
  'geocoding',
  'core',
];

const GEOMETRY_FILTER_LIBS: ['maps', 'geometry', 'core'] = ['maps', 'geometry', 'core'];

function filterListingsByAttributes(
  listings: PropertyListing[],
  maxPrice: string,
  minBeds: string,
  propertyType: 'ALL' | PropertyType
): PropertyListing[] {
  const maxPriceNum = maxPrice === 'ALL' ? Infinity : Number(maxPrice);
  const minBedsNum = Number(minBeds) || 0;

  return listings.filter((item) => {
    if (item.price > maxPriceNum) return false;
    if (item.beds < minBedsNum) return false;
    if (propertyType !== 'ALL' && item.propertyType !== propertyType) return false;
    return true;
  });
}

function ConnectedWorkspace() {
  const [mapsLib, geometryLib, coreLib] = useMapsLibraries(GEOMETRY_FILTER_LIBS);

  const [maxPrice, setMaxPrice] = useState<string>('ALL');
  const [minBeds, setMinBeds] = useState<string>('0');
  const [propertyType, setPropertyType] = useState<'ALL' | PropertyType>('ALL');
  const [searchAreaRing, setSearchAreaRing] = useState<LatLngLiteral[] | null>(null);
  const [clearAreaSignal, setClearAreaSignal] = useState(0);

  const [selectedId, setSelectedId] = useState<string | null>(SF_LISTINGS[0]?.id ?? null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectionSeq, setSelectionSeq] = useState(0);
  const [listExpanded, setListExpanded] = useState(false);

  const [targetPlace, setTargetPlace] = useState<PlaceSearchResult | null>(null);
  const [commuteResult, setCommuteResult] = useState<CommuteResult | null>(null);

  const filteredListings = useMemo(() => {
    const attrFiltered = filterListingsByAttributes(
      SF_LISTINGS,
      maxPrice,
      minBeds,
      propertyType
    );

    if (!searchAreaRing || searchAreaRing.length < 3 || !mapsLib || !geometryLib || !coreLib) {
      return attrFiltered;
    }

    const searchPolygon = new mapsLib.Polygon({ paths: searchAreaRing });
    return attrFiltered.filter((listing) =>
      geometryLib.poly.containsLocation(
        new coreLib.LatLng(listing.lat, listing.lng),
        searchPolygon
      )
    );
  }, [coreLib, geometryLib, mapsLib, maxPrice, minBeds, propertyType, searchAreaRing]);

  const activeSelectedListing = useMemo(() => {
    if (filteredListings.length === 0) return null;
    return (
      filteredListings.find((item) => item.id === selectedId) ?? filteredListings[0]
    );
  }, [filteredListings, selectedId]);

  const handleSelectListing = useCallback((id: string) => {
    setSelectedId(id);
    setSelectionSeq((seq) => seq + 1);
    setListExpanded(false);
  }, []);

  const handleResetAll = useCallback(() => {
    setMaxPrice('ALL');
    setMinBeds('0');
    setPropertyType('ALL');
    setSearchAreaRing(null);
    setClearAreaSignal((n) => n + 1);
  }, []);

  return (
    <div className="app-shell">
      <TopFilterBar
        mapsReady={true}
        maxPrice={maxPrice}
        minBeds={minBeds}
        propertyType={propertyType}
        resultsCount={filteredListings.length}
        totalCount={SF_LISTINGS.length}
        hasAreaFilter={Boolean(searchAreaRing)}
        onMaxPriceChange={setMaxPrice}
        onMinBedsChange={setMinBeds}
        onPropertyTypeChange={setPropertyType}
        onLocationPicked={setTargetPlace}
        onResetAll={handleResetAll}
      />

      <main className="workspace-split">
        <aside className="left-column" aria-label="Property listings and parcel details">
          <div className="section-header-bar">
            <span className="section-header-title">
              San Francisco Listings ({filteredListings.length})
            </span>
            {activeSelectedListing && (
              <button
                type="button"
                className="text-action-btn"
                onClick={() => setListExpanded((v) => !v)}
              >
                {listExpanded ? 'Show Parcel Details' : 'Expand List'}
              </button>
            )}
          </div>

          <PropertyList
            listings={filteredListings}
            selectedId={activeSelectedListing?.id ?? null}
            hoveredId={hoveredId}
            expanded={listExpanded || !activeSelectedListing}
            onSelect={handleSelectListing}
            onHover={setHoveredId}
          />

          {activeSelectedListing && !listExpanded && (
            <ListingDetailPanel
              listing={activeSelectedListing}
              mapsReady={true}
              hasApiKey={true}
              commuteResult={
                commuteResult?.originId === activeSelectedListing.id ? commuteResult : null
              }
              onCommuteComputed={setCommuteResult}
            />
          )}
        </aside>

        <MapPane
          allListings={SF_LISTINGS}
          filteredListings={filteredListings}
          selectedListing={activeSelectedListing}
          hoveredListingId={hoveredId}
          selectionSeq={selectionSeq}
          searchAreaRing={searchAreaRing}
          clearAreaSignal={clearAreaSignal}
          targetPlace={targetPlace}
          commuteResult={
            activeSelectedListing && commuteResult?.originId === activeSelectedListing.id
              ? commuteResult
              : null
          }
          onSelectListing={handleSelectListing}
          onHoverListing={setHoveredId}
          onSearchAreaChange={setSearchAreaRing}
        />
      </main>
    </div>
  );
}

function UnconfiguredWorkspace({ loadingMaps }: { loadingMaps: boolean }) {
  const [maxPrice, setMaxPrice] = useState<string>('ALL');
  const [minBeds, setMinBeds] = useState<string>('0');
  const [propertyType, setPropertyType] = useState<'ALL' | PropertyType>('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(SF_LISTINGS[0]?.id ?? null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [mapTypeLabel, setMapTypeLabel] = useState<'Roadmap' | 'Satellite'>('Satellite');

  const filteredListings = useMemo(
    () => filterListingsByAttributes(SF_LISTINGS, maxPrice, minBeds, propertyType),
    [maxPrice, minBeds, propertyType]
  );

  const activeSelectedListing = useMemo(() => {
    if (filteredListings.length === 0) return null;
    return filteredListings.find((item) => item.id === selectedId) ?? filteredListings[0];
  }, [filteredListings, selectedId]);

  const handleResetAll = useCallback(() => {
    setMaxPrice('ALL');
    setMinBeds('0');
    setPropertyType('ALL');
  }, []);

  return (
    <div className="app-shell">
      <TopFilterBar
        mapsReady={false}
        maxPrice={maxPrice}
        minBeds={minBeds}
        propertyType={propertyType}
        resultsCount={filteredListings.length}
        totalCount={SF_LISTINGS.length}
        hasAreaFilter={false}
        onMaxPriceChange={setMaxPrice}
        onMinBedsChange={setMinBeds}
        onPropertyTypeChange={setPropertyType}
        onLocationPicked={() => {}}
        onResetAll={handleResetAll}
      />

      <main className="workspace-split">
        <aside className="left-column" aria-label="Property listings and parcel details">
          <div className="section-header-bar">
            <span className="section-header-title">
              San Francisco Listings ({filteredListings.length})
            </span>
          </div>

          <PropertyList
            listings={filteredListings}
            selectedId={activeSelectedListing?.id ?? null}
            hoveredId={hoveredId}
            expanded={!activeSelectedListing}
            onSelect={setSelectedId}
            onHover={setHoveredId}
          />

          {activeSelectedListing && (
            <ListingDetailPanel
              listing={activeSelectedListing}
              mapsReady={false}
              hasApiKey={false}
              commuteResult={null}
              onCommuteComputed={() => {}}
            />
          )}
        </aside>

        <div id="map-container" data-testid="map-container" className="map-pane">
          <div className="map-floating-controls">
            <button
              id="draw-area-btn"
              data-testid="draw-area-btn"
              type="button"
              className="map-ctrl-btn"
              disabled
            >
              Draw Search Area
            </button>
            <button
              id="clear-area-btn"
              data-testid="clear-area-btn"
              type="button"
              className="map-ctrl-btn"
              disabled
            >
              Clear Area
            </button>
            <button
              id="map-type-toggle"
              data-testid="map-type-toggle"
              type="button"
              className="map-ctrl-btn"
              onClick={() =>
                setMapTypeLabel((prev) => (prev === 'Satellite' ? 'Roadmap' : 'Satellite'))
              }
            >
              {mapTypeLabel}
            </button>
          </div>

          <div className="map-placeholder-state">
            {loadingMaps ? (
              <>
                <h2 style={{ margin: 0, fontSize: 18 }}>
                  Loading Google Maps Platform Libraries...
                </h2>
                <p className="status-note">
                  Initializing Vector Map, Advanced Markers, Places, Street View, and Terra Draw.
                </p>
              </>
            ) : (
              <>
                <h2 style={{ margin: 0, fontSize: 18 }}>
                  Google Maps API Key Required
                </h2>
                <p className="status-note" style={{ maxWidth: 460 }}>
                  Add <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> to <code>.env.local</code>{' '}
                  and restart the server to activate the interactive vector map, price-pill
                  clusters, cadastral parcel polygons, Terra Draw, Street View, Places discovery,
                  and Routes API commute matrix.
                </p>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

export function RealEstateExplorer({ hasApiKey }: { hasApiKey: boolean }) {
  if (!hasApiKey) {
    return <UnconfiguredWorkspace loadingMaps={false} />;
  }

  return (
    <MapsErrorBoundary>
      <MapsLibraryLoader
        libraries={LIBRARIES}
        fallback={<UnconfiguredWorkspace loadingMaps={true} />}
      >
        <ConnectedWorkspace />
      </MapsLibraryLoader>
    </MapsErrorBoundary>
  );
}
