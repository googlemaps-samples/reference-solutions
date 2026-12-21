import { useCallback, useMemo, useState } from 'react';
import { useMapsLibrary } from '@googlemaps/react';
import { INITIAL_CENTER, INITIAL_ZOOM } from '../constants/maps';
import { SF_LISTINGS } from '../data/sfListings';
import type {
  CommuteSummary,
  FilterState,
  LatLngPoint,
  NearbyAmenity,
  PropertyListing,
} from '../types/realEstate';
import { TopFilterBar, type LocationSelection } from './TopFilterBar';
import { PropertyCard } from './PropertyCard';
import { ListingDetailPanel } from './ListingDetailPanel';
import { PropertyMapPane, type MapCameraCommand } from './PropertyMapPane';

const DEFAULT_FILTERS: FilterState = {
  maxPrice: null,
  minBeds: 0,
  propertyType: 'All',
};

export function RealEstateExplorer() {
  const { poly } = useMapsLibrary('geometry');
  const { Polygon } = useMapsLibrary('maps');
  const { LatLng } = useMapsLibrary('core');

  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [searchPolygon, setSearchPolygon] = useState<LatLngPoint[] | null>(
    null,
  );
  const [activeLocationLabel, setActiveLocationLabel] = useState<string | null>(
    null,
  );

  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(
    SF_LISTINGS[0].id,
  );
  const [hoveredPropertyId, setHoveredPropertyId] = useState<string | null>(
    null,
  );
  const [cameraCommand, setCameraCommand] = useState<MapCameraCommand | null>(
    null,
  );
  const [commuteSummary, setCommuteSummary] = useState<CommuteSummary | null>(
    null,
  );
  const [focusedAmenity, setFocusedAmenity] = useState<NearbyAmenity | null>(
    null,
  );
  const [, setAmenities] = useState<NearbyAmenity[]>([]);

  const filteredProperties = useMemo(() => {
    const polygonMatcher =
      searchPolygon && searchPolygon.length >= 3
        ? new Polygon({ paths: searchPolygon })
        : null;

    return SF_LISTINGS.filter((listing) => {
      if (filters.maxPrice !== null && listing.price > filters.maxPrice) {
        return false;
      }
      if (filters.minBeds > 0 && listing.beds < filters.minBeds) {
        return false;
      }
      if (
        filters.propertyType !== 'All' &&
        listing.propertyType !== filters.propertyType
      ) {
        return false;
      }
      if (polygonMatcher) {
        const inside = poly.containsLocation(
          new LatLng(listing.lat, listing.lng),
          polygonMatcher,
        );
        if (!inside) return false;
      }
      return true;
    });
  }, [LatLng, Polygon, filters, poly, searchPolygon]);

  const selectedProperty = useMemo<PropertyListing | null>(() => {
    if (filteredProperties.length === 0) return null;
    return (
      filteredProperties.find((p) => p.id === selectedPropertyId) ??
      filteredProperties[0]
    );
  }, [filteredProperties, selectedPropertyId]);

  const handleSelectProperty = useCallback((id: string) => {
    setSelectedPropertyId(id);
    setFocusedAmenity(null);
    const prop = SF_LISTINGS.find((p) => p.id === id);
    if (prop) {
      setCameraCommand((prev) => ({
        seq: (prev?.seq ?? 0) + 1,
        center: { lat: prop.lat, lng: prop.lng },
        zoom: 16,
      }));
    }
  }, []);

  const handleZoomToParcel = useCallback((property: PropertyListing) => {
    setCameraCommand((prev) => ({
      seq: (prev?.seq ?? 0) + 1,
      center: { lat: property.lat, lng: property.lng },
      zoom: 17,
    }));
  }, []);

  const handleLocationSelected = useCallback((selection: LocationSelection) => {
    setActiveLocationLabel(selection.name);
    setCameraCommand((prev) => ({
      seq: (prev?.seq ?? 0) + 1,
      center: selection.location,
      zoom: selection.viewport ? undefined : 14,
      bounds: selection.viewport,
    }));
  }, []);

  const handleResetAll = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
    setSearchPolygon(null);
    setActiveLocationLabel(null);
    setFocusedAmenity(null);
    setCommuteSummary(null);
    setSelectedPropertyId(SF_LISTINGS[0].id);
    setCameraCommand((prev) => ({
      seq: (prev?.seq ?? 0) + 1,
      center: INITIAL_CENTER,
      zoom: INITIAL_ZOOM,
    }));
  }, []);

  return (
    <div className="app-shell">
      <TopFilterBar
        filters={filters}
        onFiltersChange={setFilters}
        totalCount={SF_LISTINGS.length}
        filteredCount={filteredProperties.length}
        hasPolygonFilter={Boolean(searchPolygon && searchPolygon.length >= 3)}
        activeLocationLabel={activeLocationLabel}
        onLocationSelected={handleLocationSelected}
        onResetAll={handleResetAll}
        mapsReady
      />

      <main className="split-workspace">
        <section className="left-column" aria-label="Property listings and details">
          <div className="list-section-header">
            <span className="list-section-title">
              San Francisco Listings
              {activeLocationLabel ? ` · Near ${activeLocationLabel}` : ''}
            </span>
            {searchPolygon && (
              <span className="area-filter-badge">Area filter active</span>
            )}
          </div>

          <div data-testid="property-list" className="property-list">
            {filteredProperties.length === 0 ? (
              <div className="empty-list-state">
                <p>No properties match your current filters or drawn area.</p>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={handleResetAll}
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              filteredProperties.map((property) => (
                <PropertyCard
                  key={property.id}
                  property={property}
                  isSelected={selectedProperty?.id === property.id}
                  isHovered={hoveredPropertyId === property.id}
                  onSelect={handleSelectProperty}
                  onHoverChange={setHoveredPropertyId}
                />
              ))
            )}
          </div>

          <ListingDetailPanel
            property={selectedProperty}
            onZoomToParcel={handleZoomToParcel}
            onAmenitiesLoaded={setAmenities}
            onFocusAmenity={setFocusedAmenity}
            onCommuteComputed={setCommuteSummary}
          />
        </section>

        <PropertyMapPane
          filteredProperties={filteredProperties}
          selectedProperty={selectedProperty}
          hoveredPropertyId={hoveredPropertyId}
          hasSearchPolygon={Boolean(searchPolygon && searchPolygon.length >= 3)}
          cameraCommand={cameraCommand}
          commuteSummary={commuteSummary}
          focusedAmenity={focusedAmenity}
          onSelectProperty={handleSelectProperty}
          onHoverProperty={setHoveredPropertyId}
          onSearchPolygonChange={setSearchPolygon}
        />
      </main>
    </div>
  );
}
