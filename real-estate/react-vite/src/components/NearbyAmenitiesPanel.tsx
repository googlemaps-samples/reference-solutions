import { useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@googlemaps/react';
import {
  GraduationCap,
  ShoppingCart,
  TrainFront,
  Star,
  ExternalLink,
  Compass,
} from 'lucide-react';
import { ATTRIBUTION_IDS } from '../constants/maps';
import type { AmenityCategory, NearbyAmenity } from '../types/realEstate';

interface NearbyAmenitiesPanelProps {
  propertyId: string;
  lat: number;
  lng: number;
  onAmenitiesLoaded: (amenities: NearbyAmenity[]) => void;
  onFocusAmenity: (amenity: NearbyAmenity) => void;
}

const NEARBY_FIELDS = [
  'id',
  'displayName',
  'formattedAddress',
  'location',
  'primaryType',
  'rating',
  'userRatingCount',
  'googleMapsURI',
];

const CATEGORY_CONFIG: Array<{
  category: Exclude<AmenityCategory, 'all'>;
  label: string;
  types: string[];
}> = [
  {
    category: 'schools',
    label: 'School',
    types: ['school', 'primary_school', 'secondary_school'],
  },
  {
    category: 'groceries',
    label: 'Grocery',
    types: ['supermarket', 'grocery_store'],
  },
  {
    category: 'transit',
    label: 'Transit',
    types: [
      'transit_station',
      'subway_station',
      'light_rail_station',
      'train_station',
      'bus_station',
    ],
  },
];

function formatDistance(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(1)} km`;
}

export function NearbyAmenitiesPanel({
  propertyId,
  lat,
  lng,
  onAmenitiesLoaded,
  onFocusAmenity,
}: NearbyAmenitiesPanelProps) {
  const { Place, SearchNearbyRankPreference } = useMapsLibrary('places');
  const { spherical } = useMapsLibrary('geometry');
  const { LatLng } = useMapsLibrary('core');

  const [activeTab, setActiveTab] = useState<AmenityCategory>('all');
  const [amenities, setAmenities] = useState<NearbyAmenity[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const onAmenitiesLoadedRef = useRef(onAmenitiesLoaded);
  onAmenitiesLoadedRef.current = onAmenitiesLoaded;

  // Cache by propertyId across React StrictMode remounts / repeated clicks
  const cacheRef = useRef<Map<string, NearbyAmenity[]>>(new Map());
  const inFlightKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const cached = cacheRef.current.get(propertyId);
    if (cached) {
      setAmenities(cached);
      setErrorMessage(null);
      setLoading(false);
      onAmenitiesLoadedRef.current(cached);
      return;
    }

    if (inFlightKeyRef.current === propertyId) {
      return;
    }

    let active = true;
    inFlightKeyRef.current = propertyId;
    setLoading(true);
    setErrorMessage(null);

    const originLatLng = new LatLng(lat, lng);

    void Promise.allSettled(
      CATEGORY_CONFIG.map(async ({ category, types }) => {
        const { places } = await Place.searchNearby({
          fields: NEARBY_FIELDS,
          locationRestriction: {
            center: { lat, lng },
            radius: 5000,
          },
          includedPrimaryTypes: types,
          maxResultCount: 5,
          rankPreference: SearchNearbyRankPreference.DISTANCE,
          internalUsageAttributionIds: ATTRIBUTION_IDS,
        });

        return places
          .filter((place) => Boolean(place.location))
          .map((place): NearbyAmenity => {
            const loc = place.location!;
            const destLatLng = new LatLng(loc.lat(), loc.lng());
            const distanceMeters = spherical.computeDistanceBetween(
              originLatLng,
              destLatLng,
            );
            return {
              id: place.id,
              name: place.displayName ?? 'Unnamed place',
              address: place.formattedAddress ?? '',
              category,
              primaryType: place.primaryType ?? category,
              location: { lat: loc.lat(), lng: loc.lng() },
              distanceMeters,
              rating: place.rating ?? null,
              userRatingCount: place.userRatingCount ?? null,
              googleMapsUri: place.googleMapsURI ?? null,
            };
          });
      }),
    )
      .then((results) => {
        if (!active) return;

        const merged: NearbyAmenity[] = [];
        const seenIds = new Set<string>();
        let allRejected = true;
        let firstRejectionReason = '';

        for (const res of results) {
          if (res.status === 'fulfilled') {
            allRejected = false;
            for (const item of res.value) {
              if (!seenIds.has(item.id)) {
                seenIds.add(item.id);
                merged.push(item);
              }
            }
          } else if (!firstRejectionReason) {
            firstRejectionReason =
              res.reason instanceof Error
                ? res.reason.message
                : 'Places Nearby Search failed';
          }
        }

        merged.sort((a, b) => a.distanceMeters - b.distanceMeters);

        if (allRejected) {
          setErrorMessage(
            firstRejectionReason ||
              'Unable to load nearby amenities via Places API (New).',
          );
          setAmenities([]);
          onAmenitiesLoadedRef.current([]);
        } else {
          cacheRef.current.set(propertyId, merged);
          setAmenities(merged);
          onAmenitiesLoadedRef.current(merged);
        }
      })
      .finally(() => {
        if (inFlightKeyRef.current === propertyId) {
          inFlightKeyRef.current = null;
        }
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
      inFlightKeyRef.current = null;
    };
  }, [LatLng, Place, SearchNearbyRankPreference, lat, lng, propertyId, spherical]);

  const visibleAmenities =
    activeTab === 'all'
      ? amenities
      : amenities.filter((a) => a.category === activeTab);

  const counts = {
    all: amenities.length,
    schools: amenities.filter((a) => a.category === 'schools').length,
    groceries: amenities.filter((a) => a.category === 'groceries').length,
    transit: amenities.filter((a) => a.category === 'transit').length,
  };

  return (
    <section
      data-testid="nearby-amenities-panel"
      className="detail-section"
    >
      <div className="detail-section-head">
        <h4>
          <Compass size={14} /> Nearby Amenities (5 km)
        </h4>
        <span className="section-meta">Places API (New)</span>
      </div>

      <div className="amenity-tabs" role="tablist" aria-label="Amenity categories">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'all'}
          data-testid="amenity-tab-all"
          className={`amenity-tab${activeTab === 'all' ? ' is-active' : ''}`}
          onClick={() => setActiveTab('all')}
        >
          All ({counts.all})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'schools'}
          data-testid="amenity-tab-schools"
          className={`amenity-tab${activeTab === 'schools' ? ' is-active' : ''}`}
          onClick={() => setActiveTab('schools')}
        >
          <GraduationCap size={12} /> Schools ({counts.schools})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'groceries'}
          data-testid="amenity-tab-groceries"
          className={`amenity-tab${activeTab === 'groceries' ? ' is-active' : ''}`}
          onClick={() => setActiveTab('groceries')}
        >
          <ShoppingCart size={12} /> Groceries ({counts.groceries})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'transit'}
          data-testid="amenity-tab-transit"
          className={`amenity-tab${activeTab === 'transit' ? ' is-active' : ''}`}
          onClick={() => setActiveTab('transit')}
        >
          <TrainFront size={12} /> Transit ({counts.transit})
        </button>
      </div>

      {loading && (
        <div className="panel-loading-state">
          Discovering schools, groceries, and transit within 5 km...
        </div>
      )}

      {!loading && errorMessage && (
        <div className="panel-error-state" role="alert">
          {errorMessage}
        </div>
      )}

      {!loading && !errorMessage && (
        <ul
          data-testid="nearby-amenities-list"
          className="nearby-amenities-list"
        >
          {visibleAmenities.length === 0 ? (
            <li className="amenity-empty">
              No places found in this category within 5 km.
            </li>
          ) : (
            visibleAmenities.map((item) => (
              <li key={item.id} className="amenity-item">
                <button
                  type="button"
                  className="amenity-focus-btn"
                  onClick={() => onFocusAmenity(item)}
                  title="Pan map to amenity"
                >
                  <span className={`amenity-badge badge-${item.category}`}>
                    {item.category === 'schools' && <GraduationCap size={12} />}
                    {item.category === 'groceries' && <ShoppingCart size={12} />}
                    {item.category === 'transit' && <TrainFront size={12} />}
                  </span>
                  <span className="amenity-info">
                    <span className="amenity-name">{item.name}</span>
                    <span className="amenity-sub">
                      {formatDistance(item.distanceMeters)}
                      {item.rating !== null && (
                        <span className="amenity-rating">
                          {' '}
                          · <Star size={11} fill="currentColor" />{' '}
                          {item.rating.toFixed(1)}
                          {item.userRatingCount
                            ? ` (${item.userRatingCount})`
                            : ''}
                        </span>
                      )}
                    </span>
                  </span>
                </button>
                {item.googleMapsUri && (
                  <a
                    href={item.googleMapsUri}
                    target="_blank"
                    rel="noreferrer"
                    className="amenity-external-link"
                    aria-label={`Open ${item.name} on Google Maps`}
                  >
                    <ExternalLink size={13} />
                  </a>
                )}
              </li>
            ))
          )}
        </ul>
      )}
    </section>
  );
}
