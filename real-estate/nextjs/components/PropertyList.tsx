'use client';

import { formatCurrency } from '@/data/listings';
import type { PropertyListing } from '@/types/real-estate';

interface PropertyListProps {
  listings: PropertyListing[];
  selectedId: string | null;
  hoveredId: string | null;
  expanded: boolean;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
}

export function PropertyList({
  listings,
  selectedId,
  hoveredId,
  expanded,
  onSelect,
  onHover,
}: PropertyListProps) {
  return (
    <div
      id="property-list"
      data-testid="property-list"
      className={`property-list${expanded ? ' is-expanded' : ''}`}
    >
      {listings.length === 0 ? (
        <div className="empty-state-box">
          No properties match the active price, bedroom, property type, or drawn search area
          filters. Adjust filters or clear the search polygon to view all San Francisco listings.
        </div>
      ) : (
        listings.map((listing) => {
          const isSelected = listing.id === selectedId;
          const isHovered = listing.id === hoveredId;

          return (
            <button
              key={listing.id}
              type="button"
              data-testid="property-card"
              data-listing-id={listing.id}
              className={`property-card${isSelected ? ' is-selected' : ''}${
                isHovered ? ' is-hovered' : ''
              }`}
              onClick={() => onSelect(listing.id)}
              onMouseEnter={() => onHover(listing.id)}
              onMouseLeave={() => onHover(null)}
            >
              <div
                className="property-thumb"
                style={{
                  background: `linear-gradient(135deg, ${listing.accentColor} 0%, #0f172a 100%)`,
                }}
              >
                <span className="property-thumb-tag">{listing.propertyType}</span>
                <span className="property-thumb-apn">APN {listing.apn}</span>
              </div>

              <div className="property-card-body">
                <div>
                  <div className="property-price-row">
                    <span className="property-price">{formatCurrency(listing.price)}</span>
                    <span className="property-neighborhood-chip">{listing.neighborhood}</span>
                  </div>
                  <div className="property-specs">
                    {listing.beds} bd · {listing.baths} ba · {listing.sqft.toLocaleString()} sqft
                  </div>
                </div>
                <div className="property-address">
                  {listing.address}, {listing.city}
                </div>
              </div>
            </button>
          );
        })
      )}
    </div>
  );
}
