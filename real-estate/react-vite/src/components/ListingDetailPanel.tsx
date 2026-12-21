import { ZoomIn, Landmark, Ruler, Calendar, FileCheck2 } from 'lucide-react';
import { formatPriceFull } from '../data/sfListings';
import type {
  CommuteSummary,
  NearbyAmenity,
  PropertyListing,
} from '../types/realEstate';
import { StreetViewPreview } from './StreetViewPreview';
import { NearbyAmenitiesPanel } from './NearbyAmenitiesPanel';
import { CommuteCalculator } from './CommuteCalculator';

interface ListingDetailPanelProps {
  property: PropertyListing | null;
  onZoomToParcel: (property: PropertyListing) => void;
  onAmenitiesLoaded: (amenities: NearbyAmenity[]) => void;
  onFocusAmenity: (amenity: NearbyAmenity) => void;
  onCommuteComputed: (summary: CommuteSummary | null) => void;
}

export function ListingDetailPanel({
  property,
  onZoomToParcel,
  onAmenitiesLoaded,
  onFocusAmenity,
  onCommuteComputed,
}: ListingDetailPanelProps) {
  if (!property) {
    return (
      <aside
        data-testid="listing-detail-panel"
        className="listing-detail-panel is-empty"
      >
        <p className="detail-empty-msg">
          Select a property card or map price marker to inspect its cadastral
          parcel boundary, Street View preview, nearby amenities, and workplace
          commute ETAs.
        </p>
      </aside>
    );
  }

  return (
    <aside
      data-testid="listing-detail-panel"
      className="listing-detail-panel"
    >
      <div className="detail-header-card">
        <div className="detail-header-top">
          <div>
            <span className="detail-neighborhood">{property.neighborhood}</span>
            <h2 className="detail-title">{property.title}</h2>
            <p className="detail-address">
              {property.address}, {property.city} {property.zip}
            </p>
          </div>
          <div className="detail-price-col">
            <strong className="detail-price">
              {formatPriceFull(property.price)}
            </strong>
            <button
              type="button"
              className="btn-outline-xs"
              onClick={() => onZoomToParcel(property)}
              title="Zoom map to cadastral parcel outline"
            >
              <ZoomIn size={12} /> Zoom to Lot
            </button>
          </div>
        </div>

        <p className="detail-description">{property.description}</p>

        <div className="parcel-meta-grid">
          <div className="parcel-meta-item">
            <FileCheck2 size={13} />
            <div>
              <span className="meta-label">Parcel APN</span>
              <span className="meta-value">{property.apn}</span>
            </div>
          </div>
          <div className="parcel-meta-item">
            <Landmark size={13} />
            <div>
              <span className="meta-label">Zoning</span>
              <span className="meta-value">{property.zoning}</span>
            </div>
          </div>
          <div className="parcel-meta-item">
            <Ruler size={13} />
            <div>
              <span className="meta-label">Lot Size</span>
              <span className="meta-value">
                {property.lotSqft.toLocaleString()} sqft
              </span>
            </div>
          </div>
          <div className="parcel-meta-item">
            <Calendar size={13} />
            <div>
              <span className="meta-label">Built</span>
              <span className="meta-value">{property.yearBuilt}</span>
            </div>
          </div>
        </div>

        <div className="detail-highlights">
          {property.highlights.map((tag) => (
            <span key={tag} className="highlight-pill">
              {tag}
            </span>
          ))}
        </div>
      </div>

      <StreetViewPreview
        address={property.address}
        lat={property.lat}
        lng={property.lng}
      />

      <NearbyAmenitiesPanel
        propertyId={property.id}
        lat={property.lat}
        lng={property.lng}
        onAmenitiesLoaded={onAmenitiesLoaded}
        onFocusAmenity={onFocusAmenity}
      />

      <CommuteCalculator
        propertyId={property.id}
        propertyLat={property.lat}
        propertyLng={property.lng}
        onCommuteComputed={onCommuteComputed}
      />
    </aside>
  );
}
