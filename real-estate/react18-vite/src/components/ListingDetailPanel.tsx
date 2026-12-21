import React from 'react';
import { X, Layers, Calendar, Ruler, Building, BedDouble, Bath, Maximize2 } from 'lucide-react';
import { formatFullPrice } from '../data/properties';
import type { CommuteResult, NearbyAmenity, PropertyListing } from '../types/realEstate';
import { StreetViewPreview } from './StreetViewPreview';
import { NearbyAmenitiesPanel } from './NearbyAmenitiesPanel';
import { CommuteCalculatorPanel } from './CommuteCalculatorPanel';

interface ListingDetailPanelProps {
  property: PropertyListing;
  selectedAmenityId: string | null;
  onSelectAmenity: (amenity: NearbyAmenity | null) => void;
  commuteResult: CommuteResult | null;
  onCommuteResult: (result: CommuteResult | null) => void;
  onClose: () => void;
}

export const ListingDetailPanel: React.FC<ListingDetailPanelProps> = ({
  property,
  selectedAmenityId,
  onSelectAmenity,
  commuteResult,
  onCommuteResult,
  onClose,
}) => {
  return (
    <section
      id="listing-detail-panel"
      data-testid="listing-detail-panel"
      className="listing-detail-panel"
      aria-label={`Details for ${property.address}`}
    >
      <div className="detail-hero">
        <div className="detail-hero-top">
          <div>
            <span className="detail-neighborhood-pill">{property.neighborhood}</span>
            <h2 className="detail-price">{formatFullPrice(property.price)}</h2>
            <p className="detail-address">{property.address}</p>
            <p className="detail-city">{property.cityStateZip}</p>
          </div>
          <button
            type="button"
            className="detail-close-btn"
            onClick={onClose}
            aria-label="Close listing details"
            title="Collapse listing details"
          >
            <X size={16} />
          </button>
        </div>

        <div className="detail-key-metrics">
          <div className="metric-box">
            <BedDouble size={14} />
            <span>
              <strong>{property.beds}</strong> Beds
            </span>
          </div>
          <div className="metric-box">
            <Bath size={14} />
            <span>
              <strong>{property.baths}</strong> Baths
            </span>
          </div>
          <div className="metric-box">
            <Maximize2 size={14} />
            <span>
              <strong>{property.sqft.toLocaleString()}</strong> Sq Ft
            </span>
          </div>
        </div>

        <p className="detail-description">{property.description}</p>
      </div>

      <div className="detail-card parcel-card">
        <div className="detail-card-header">
          <div className="detail-card-title-row">
            <Layers size={15} />
            <h3>Cadastral Parcel &amp; Lot Boundary</h3>
          </div>
          <span className="detail-chip parcel-active-chip">Outlined on Map</span>
        </div>

        <div className="parcel-grid">
          <div className="parcel-stat">
            <span className="parcel-label">Assessor Parcel (APN)</span>
            <span className="parcel-value">{property.parcelId}</span>
          </div>
          <div className="parcel-stat">
            <span className="parcel-label">
              <Ruler size={12} /> Lot Area
            </span>
            <span className="parcel-value">{property.lotSizeSqFt.toLocaleString()} sq ft</span>
          </div>
          <div className="parcel-stat">
            <span className="parcel-label">
              <Building size={12} /> Zoning
            </span>
            <span className="parcel-value">{property.zoning}</span>
          </div>
          <div className="parcel-stat">
            <span className="parcel-label">
              <Calendar size={12} /> Year Built
            </span>
            <span className="parcel-value">{property.yearBuilt}</span>
          </div>
        </div>
      </div>

      <StreetViewPreview property={property} />

      <NearbyAmenitiesPanel
        property={property}
        selectedAmenityId={selectedAmenityId}
        onSelectAmenity={onSelectAmenity}
      />

      <CommuteCalculatorPanel
        property={property}
        commuteResult={commuteResult}
        onCommuteResult={onCommuteResult}
      />
    </section>
  );
};
