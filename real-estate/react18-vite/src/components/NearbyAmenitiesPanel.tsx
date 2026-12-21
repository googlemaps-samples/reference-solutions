import React, { useEffect, useRef, useState } from 'react';
import { GraduationCap, ShoppingCart, TrainFront, Star, Compass } from 'lucide-react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import type { AmenityCategory, NearbyAmenity, PropertyListing } from '../types/realEstate';

interface NearbyAmenitiesPanelProps {
  property: PropertyListing;
  selectedAmenityId: string | null;
  onSelectAmenity: (amenity: NearbyAmenity | null) => void;
}

const CATEGORY_CONFIG: Array<{
  key: Exclude<AmenityCategory, 'all'>;
  label: string;
  types: string[];
}> = [
  {
    key: 'schools',
    label: 'Schools',
    types: ['school', 'primary_school', 'secondary_school'],
  },
  {
    key: 'groceries',
    label: 'Groceries',
    types: ['grocery_store', 'supermarket'],
  },
  {
    key: 'transit',
    label: 'Transit',
    types: ['transit_station', 'subway_station', 'light_rail_station', 'train_station'],
  },
];

function formatDistance(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(1)} km`;
}

function formatPrimaryType(primaryType: string): string {
  return primaryType
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export const NearbyAmenitiesPanel: React.FC<NearbyAmenitiesPanelProps> = ({
  property,
  selectedAmenityId,
  onSelectAmenity,
}) => {
  const placesLib = useMapsLibrary('places');
  const geometryLib = useMapsLibrary('geometry');
  const coreLib = useMapsLibrary('core');

  const [activeTab, setActiveTab] = useState<AmenityCategory>('all');
  const [amenities, setAmenities] = useState<NearbyAmenity[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState<number>(0);

  const cacheRef = useRef<Record<string, NearbyAmenity[]>>({});
  const inFlightRef = useRef<{ key: string; promise: Promise<NearbyAmenity[]> } | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);

  const requestKey = `${property.id}:${property.lat.toFixed(5)},${property.lng.toFixed(5)}:${retryToken}`;

  useEffect(() => {
    if (!placesLib || !geometryLib || !coreLib) return;

    if (cacheRef.current[property.id] && retryToken === 0) {
      setAmenities(cacheRef.current[property.id]);
      setLoading(false);
      setErrorMsg(null);
      return;
    }

    if (lastFetchedKeyRef.current === requestKey) {
      return;
    }

    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);

    const fetchAllCategories = async (): Promise<NearbyAmenity[]> => {
      const originLatLng = new coreLib.LatLng(property.lat, property.lng);
      const center = { lat: property.lat, lng: property.lng };

      const results = await Promise.all(
        CATEGORY_CONFIG.map(async (cat) => {
          const { places } = await placesLib.Place.searchNearby({
            fields: [
              'id',
              'displayName',
              'formattedAddress',
              'location',
              'primaryType',
              'rating',
              'userRatingCount',
            ],
            locationRestriction: {
              center,
              radius: 5000,
            },
            includedPrimaryTypes: cat.types,
            maxResultCount: 5,
            rankPreference: placesLib.SearchNearbyRankPreference.DISTANCE,
          });

          const items: NearbyAmenity[] = [];
          for (const place of places) {
            if (!place.location) continue;
            const lat = place.location.lat();
            const lng = place.location.lng();
            const dist = geometryLib.spherical.computeDistanceBetween(
              originLatLng,
              place.location
            );
            items.push({
              id: place.id,
              name: place.displayName ?? 'Unnamed Place',
              address: place.formattedAddress ?? '',
              category: cat.key,
              primaryType: place.primaryType ?? cat.key,
              lat,
              lng,
              distanceMeters: dist,
              rating: place.rating ?? undefined,
              userRatingCount: place.userRatingCount ?? undefined,
            });
          }
          return items;
        })
      );

      // Deduplicate by place id and sort by distance
      const seen: Record<string, boolean> = {};
      const merged: NearbyAmenity[] = [];
      for (const group of results) {
        for (const item of group) {
          if (!seen[item.id]) {
            seen[item.id] = true;
            merged.push(item);
          }
        }
      }
      merged.sort((a, b) => a.distanceMeters - b.distanceMeters);
      return merged;
    };

    let activePromise: Promise<NearbyAmenity[]>;
    if (inFlightRef.current && inFlightRef.current.key === requestKey) {
      activePromise = inFlightRef.current.promise;
    } else {
      activePromise = fetchAllCategories();
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    activePromise
      .then((items) => {
        if (cancelled) return;
        lastFetchedKeyRef.current = requestKey;
        cacheRef.current[property.id] = items;
        setAmenities(items);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        lastFetchedKeyRef.current = requestKey;
        const message =
          err instanceof Error ? err.message : 'Unable to load nearby Places within 5 km.';
        setErrorMsg(message);
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [placesLib, geometryLib, coreLib, requestKey, property.id, property.lat, property.lng, retryToken]);

  const filteredAmenities =
    activeTab === 'all'
      ? amenities
      : amenities.filter((item) => item.category === activeTab);

  const countByCategory = (cat: Exclude<AmenityCategory, 'all'>) =>
    amenities.filter((a) => a.category === cat).length;

  return (
    <div
      id="nearby-amenities-panel"
      data-testid="nearby-amenities-panel"
      className="detail-card"
    >
      <div className="detail-card-header">
        <div className="detail-card-title-row">
          <Compass size={15} />
          <h3>Nearby Neighborhood Amenities</h3>
        </div>
        <span className="detail-chip">Within 5 km</span>
      </div>

      <div className="amenity-tabs" role="tablist" aria-label="Amenity categories">
        <button
          id="amenity-tab-all"
          data-testid="amenity-tab-all"
          type="button"
          role="tab"
          aria-selected={activeTab === 'all'}
          className={`amenity-tab${activeTab === 'all' ? ' is-active' : ''}`}
          onClick={() => setActiveTab('all')}
        >
          All ({amenities.length})
        </button>
        <button
          id="amenity-tab-schools"
          data-testid="amenity-tab-schools"
          type="button"
          role="tab"
          aria-selected={activeTab === 'schools'}
          className={`amenity-tab${activeTab === 'schools' ? ' is-active' : ''}`}
          onClick={() => setActiveTab('schools')}
        >
          <GraduationCap size={13} />
          Schools ({countByCategory('schools')})
        </button>
        <button
          id="amenity-tab-groceries"
          data-testid="amenity-tab-groceries"
          type="button"
          role="tab"
          aria-selected={activeTab === 'groceries'}
          className={`amenity-tab${activeTab === 'groceries' ? ' is-active' : ''}`}
          onClick={() => setActiveTab('groceries')}
        >
          <ShoppingCart size={13} />
          Groceries ({countByCategory('groceries')})
        </button>
        <button
          id="amenity-tab-transit"
          data-testid="amenity-tab-transit"
          type="button"
          role="tab"
          aria-selected={activeTab === 'transit'}
          className={`amenity-tab${activeTab === 'transit' ? ' is-active' : ''}`}
          onClick={() => setActiveTab('transit')}
        >
          <TrainFront size={13} />
          Transit ({countByCategory('transit')})
        </button>
      </div>

      {loading && (
        <div className="amenity-status">Discovering nearby schools, groceries &amp; transit…</div>
      )}

      {!loading && errorMsg && (
        <div className="amenity-error">
          <span>{errorMsg}</span>
          <button
            type="button"
            className="btn-link"
            onClick={() => setRetryToken((t) => t + 1)}
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !errorMsg && (
        <div
          id="nearby-amenities-list"
          data-testid="nearby-amenities-list"
          className="amenities-list"
        >
          {filteredAmenities.length === 0 ? (
            <div className="amenity-status">No amenities found in this category within 5 km.</div>
          ) : (
            filteredAmenities.map((item) => {
              const isSelected = item.id === selectedAmenityId;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`amenity-row${isSelected ? ' is-selected' : ''}`}
                  onClick={() => onSelectAmenity(isSelected ? null : item)}
                >
                  <div className={`amenity-icon-pill category-${item.category}`}>
                    {item.category === 'schools' && <GraduationCap size={14} />}
                    {item.category === 'groceries' && <ShoppingCart size={14} />}
                    {item.category === 'transit' && <TrainFront size={14} />}
                  </div>
                  <div className="amenity-info">
                    <div className="amenity-name-row">
                      <span className="amenity-name">{item.name}</span>
                      <span className="amenity-distance">{formatDistance(item.distanceMeters)}</span>
                    </div>
                    <div className="amenity-meta-row">
                      <span className="amenity-type">{formatPrimaryType(item.primaryType)}</span>
                      {typeof item.rating === 'number' && (
                        <span className="amenity-rating">
                          <Star size={11} fill="currentColor" />
                          {item.rating.toFixed(1)}
                          {item.userRatingCount ? ` (${item.userRatingCount})` : ''}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
