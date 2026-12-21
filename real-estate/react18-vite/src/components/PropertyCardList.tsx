import React from 'react';
import { BedDouble, Bath, Maximize2, MapPin, Layers } from 'lucide-react';
import { formatFullPrice } from '../data/properties';
import type { PropertyListing } from '../types/realEstate';

interface PropertyCardListProps {
  properties: PropertyListing[];
  selectedPropertyId: string | null;
  hoveredPropertyId: string | null;
  hasDrawnPolygon: boolean;
  onSelectProperty: (property: PropertyListing) => void;
  onHoverProperty: (propertyId: string | null) => void;
  onResetFilters: () => void;
}

export const PropertyCardList: React.FC<PropertyCardListProps> = ({
  properties,
  selectedPropertyId,
  hoveredPropertyId,
  hasDrawnPolygon,
  onSelectProperty,
  onHoverProperty,
  onResetFilters,
}) => {
  return (
    <section className="property-list-section" aria-label="Property listings">
      <div className="section-header-row">
        <h2 className="section-title">
          San Francisco Listings
          {hasDrawnPolygon && <span className="area-filter-pill">Inside Search Area</span>}
        </h2>
        <span className="section-caption">Click any home for parcel &amp; commute</span>
      </div>

      {properties.length === 0 ? (
        <div className="empty-listings-card" data-testid="property-list">
          <MapPin size={24} className="empty-icon" />
          <h3>No matching properties</h3>
          <p>
            {hasDrawnPolygon
              ? 'No listings match your filters inside the drawn polygon.'
              : 'Try expanding your price, bedroom, or property type filters.'}
          </p>
          <button type="button" className="btn-secondary" onClick={onResetFilters}>
            Reset Filters &amp; Search Area
          </button>
        </div>
      ) : (
        <div id="property-list" data-testid="property-list" className="property-card-grid">
          {properties.map((property) => {
            const isSelected = property.id === selectedPropertyId;
            const isHovered = property.id === hoveredPropertyId;

            return (
              <article
                key={property.id}
                data-testid="property-card"
                data-property-id={property.id}
                className={`property-card${isSelected ? ' is-selected' : ''}${
                  isHovered ? ' is-hovered' : ''
                }`}
                onClick={() => onSelectProperty(property)}
                onMouseEnter={() => onHoverProperty(property.id)}
                onMouseLeave={() => onHoverProperty(null)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectProperty(property);
                  }
                }}
                tabIndex={0}
                role="button"
                aria-pressed={isSelected}
              >
                <div className="property-card-top">
                  <div className="property-price-row">
                    <span className="property-price">{formatFullPrice(property.price)}</span>
                    <span className="property-type-badge">{property.propertyType}</span>
                  </div>
                  <span className="property-dom">{property.daysOnMarket}d on market</span>
                </div>

                <h3 className="property-address">{property.address}</h3>
                <p className="property-neighborhood">
                  {property.neighborhood} · {property.cityStateZip}
                </p>

                <div className="property-specs-row">
                  <span className="spec-item">
                    <BedDouble size={14} />
                    <strong>{property.beds}</strong> bd
                  </span>
                  <span className="spec-item">
                    <Bath size={14} />
                    <strong>{property.baths}</strong> ba
                  </span>
                  <span className="spec-item">
                    <Maximize2 size={14} />
                    <strong>{property.sqft.toLocaleString()}</strong> sqft
                  </span>
                  <span className="spec-item spec-parcel">
                    <Layers size={13} />
                    {property.parcelId}
                  </span>
                </div>

                <div className="property-highlights-row">
                  {property.highlights.map((tag) => (
                    <span key={tag} className="highlight-chip">
                      {tag}
                    </span>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
