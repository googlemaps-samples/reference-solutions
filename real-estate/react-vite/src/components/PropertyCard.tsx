import { BedDouble, Bath, Maximize2, MapPin } from 'lucide-react';
import { formatPriceFull } from '../data/sfListings';
import type { PropertyListing } from '../types/realEstate';

interface PropertyCardProps {
  property: PropertyListing;
  isSelected: boolean;
  isHovered: boolean;
  onSelect: (id: string) => void;
  onHoverChange: (id: string | null) => void;
}

export function PropertyCard({
  property,
  isSelected,
  isHovered,
  onSelect,
  onHoverChange,
}: PropertyCardProps) {
  return (
    <article
      data-testid="property-card"
      data-property-id={property.id}
      className={`property-card${isSelected ? ' is-selected' : ''}${
        isHovered ? ' is-hovered' : ''
      }`}
      onClick={() => onSelect(property.id)}
      onMouseEnter={() => onHoverChange(property.id)}
      onMouseLeave={() => onHoverChange(null)}
      role="button"
      tabIndex={0}
      aria-pressed={isSelected}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(property.id);
        }
      }}
    >
      <div
        className="property-card-thumb"
        style={{
          background: `linear-gradient(135deg, ${property.accentColor}1f 0%, ${property.accentColor}44 100%)`,
          borderColor: `${property.accentColor}33`,
        }}
      >
        <svg
          viewBox="0 0 88 64"
          className="property-arch-svg"
          aria-hidden="true"
        >
          <rect
            x="10"
            y="24"
            width="68"
            height="32"
            rx="3"
            fill="#ffffff"
            stroke={property.accentColor}
            strokeWidth="2"
          />
          <polygon
            points="6,26 44,7 82,26"
            fill={property.accentColor}
            opacity="0.9"
          />
          <rect
            x="20"
            y="32"
            width="12"
            height="12"
            rx="1.5"
            fill={`${property.accentColor}26`}
            stroke={property.accentColor}
            strokeWidth="1.4"
          />
          <rect
            x="56"
            y="32"
            width="12"
            height="12"
            rx="1.5"
            fill={`${property.accentColor}26`}
            stroke={property.accentColor}
            strokeWidth="1.4"
          />
          <rect
            x="38"
            y="36"
            width="12"
            height="20"
            rx="1.5"
            fill={property.accentColor}
          />
        </svg>
        <span className="property-type-chip">{property.propertyType}</span>
      </div>

      <div className="property-card-body">
        <div className="property-card-header">
          <strong className="property-price">
            {formatPriceFull(property.price)}
          </strong>
          <span className="property-apn">APN {property.apn}</span>
        </div>

        <div className="property-specs">
          <span>
            <BedDouble size={13} /> {property.beds} bd
          </span>
          <span>
            <Bath size={13} /> {property.baths} ba
          </span>
          <span>
            <Maximize2 size={12} /> {property.sqft.toLocaleString()} sqft
          </span>
        </div>

        <div className="property-address-line">
          <span className="property-address">{property.address}</span>
          <span className="property-neighborhood">
            <MapPin size={11} /> {property.neighborhood}
          </span>
        </div>
      </div>
    </article>
  );
}
