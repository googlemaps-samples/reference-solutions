import { memo, useCallback } from 'react';
import { Coffee, Landmark, MapPin, Trees, Utensils } from 'lucide-react';
import { CATEGORY_META } from '../constants/london';
import type { CommunitySpot, NormalizedPlace, PlaceCategory } from '../types/neighborhood';

interface PlaceMarkerProps {
  place: NormalizedPlace;
  isSelected: boolean;
  isCompared: boolean;
  onSelect: (placeId: string) => void;
}

function CategoryGlyph({ category }: { category: PlaceCategory }) {
  switch (category) {
    case 'restaurant':
      return <Utensils size={13} strokeWidth={2.3} />;
    case 'cafe':
      return <Coffee size={13} strokeWidth={2.3} />;
    case 'museum':
      return <Landmark size={13} strokeWidth={2.3} />;
    case 'park':
      return <Trees size={13} strokeWidth={2.3} />;
  }
}

export const PlaceMarker = memo(function PlaceMarker({
  place,
  isSelected,
  isCompared,
  onSelect,
}: PlaceMarkerProps) {
  const meta = CATEGORY_META[place.category];

  const handleMarkerClick = useCallback(() => {
    onSelect(place.id);
  }, [onSelect, place.id]);

  return (
    <gmp-advanced-marker
      position={place.position}
      title={place.displayName}
      gmpClickable
      zIndex={isSelected ? 200 : isCompared ? 120 : 20}
      ongmp-click={handleMarkerClick}
    >
      <div
        className={`spot-pin ${isSelected ? 'is-selected' : ''} ${
          isCompared ? 'is-compared' : ''
        }`}
        style={{
          backgroundColor: meta.color,
          borderColor: isSelected ? '#0F172A' : '#FFFFFF',
        }}
        data-category={place.category}
      >
        <span className="spot-pin__icon">
          <CategoryGlyph category={place.category} />
        </span>
        {place.rating !== null && (
          <span className="spot-pin__rating">{place.rating.toFixed(1)}</span>
        )}
        {isCompared && <span className="spot-pin__compare-dot" title="In comparison" />}
      </div>
    </gmp-advanced-marker>
  );
});

interface CommunitySpotMarkerProps {
  spot: CommunitySpot;
  isSelected: boolean;
  onSelect: (spot: CommunitySpot) => void;
}

export const CommunitySpotMarker = memo(function CommunitySpotMarker({
  spot,
  isSelected,
  onSelect,
}: CommunitySpotMarkerProps) {
  const handleClick = useCallback(() => {
    onSelect(spot);
  }, [onSelect, spot]);

  return (
    <gmp-advanced-marker
      position={spot.position}
      title={`Community Spot: ${spot.name}`}
      gmpClickable
      zIndex={isSelected ? 220 : 150}
      ongmp-click={handleClick}
    >
      <div className={`community-pin ${isSelected ? 'is-selected' : ''}`}>
        <MapPin size={14} strokeWidth={2.4} />
        <span className="community-pin__label">{spot.name}</span>
      </div>
    </gmp-advanced-marker>
  );
});
