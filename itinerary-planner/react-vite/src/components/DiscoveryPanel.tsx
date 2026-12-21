import { useState } from 'react';
import {
  Building2,
  Camera,
  Check,
  Clock,
  ExternalLink,
  MapPin,
  Plus,
  Star,
  Utensils,
} from 'lucide-react';
import { DAY_META, DISCOVERY_CATEGORIES } from '../constants/maps';
import type { DiscoveryCategory, ItineraryDayId, PlaceCardItem } from '../types/itinerary';

interface DiscoveryPanelProps {
  activeCategory: DiscoveryCategory;
  results: PlaceCardItem[];
  isLoading: boolean;
  error: string | null;
  dayStops: Record<ItineraryDayId, PlaceCardItem[]>;
  selectedPlaceId: string | null;
  onChangeCategory: (category: DiscoveryCategory) => void;
  onAddStopToDay: (dayId: ItineraryDayId, place: PlaceCardItem) => void;
  onInspectPlace: (place: PlaceCardItem) => void;
}

function getTodayHoursLine(weekdayDescriptions: string[]): string | null {
  if (weekdayDescriptions.length === 0) return null;
  // regularOpeningHours.weekdayDescriptions starts on Monday (index 0) through Sunday (index 6)
  const jsDay = new Date().getDay(); // 0 = Sunday, 1 = Monday ...
  const mondayFirstIdx = jsDay === 0 ? 6 : jsDay - 1;
  return weekdayDescriptions[mondayFirstIdx] ?? weekdayDescriptions[0] ?? null;
}

export function DiscoveryPanel({
  activeCategory,
  results,
  isLoading,
  error,
  dayStops,
  selectedPlaceId,
  onChangeCategory,
  onAddStopToDay,
  onInspectPlace,
}: DiscoveryPanelProps) {
  const [expandedHoursIds, setExpandedHoursIds] = useState<Record<string, boolean>>({});

  const toggleHours = (placeId: string) => {
    setExpandedHoursIds((prev) => ({
      ...prev,
      [placeId]: !prev[placeId],
    }));
  };

  return (
    <section className="panel-section discovery-section" aria-label="Place discovery">
      <div className="discovery-header">
        <h2 className="section-title">Discover Places</h2>
        <div
          className="category-tabs"
          data-testid="discovery-category-tabs"
          role="tablist"
        >
          {DISCOVERY_CATEGORIES.map((cat) => {
            const isActive = cat.id === activeCategory;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`category-tab ${isActive ? 'is-active' : ''}`}
                onClick={() => onChangeCategory(cat.id)}
              >
                {cat.id === 'attractions' && <MapPin size={13} />}
                {cat.id === 'restaurants' && <Utensils size={13} />}
                {cat.id === 'hotels' && <Building2 size={13} />}
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="discovery-results-list" data-testid="discovery-results-list">
        {isLoading ? (
          <div className="discovery-skeleton-list" aria-busy="true">
            {[1, 2, 3].map((n) => (
              <div key={n} className="discovery-skeleton-card">
                <div className="skeleton-thumb" />
                <div className="skeleton-lines">
                  <div className="skeleton-line wide" />
                  <div className="skeleton-line medium" />
                  <div className="skeleton-line short" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="discovery-empty-state" role="alert">
            <p>{error}</p>
          </div>
        ) : results.length === 0 ? (
          <div className="discovery-empty-state">
            <p>No live Places API (New) results found for this category.</p>
          </div>
        ) : (
          results.map((item) => {
            const inDay1 = dayStops.day1.some((s) => s.id === item.id);
            const inDay2 = dayStops.day2.some((s) => s.id === item.id);
            const isSelected = item.id === selectedPlaceId;
            const todayHours = getTodayHoursLine(item.weekdayDescriptions);
            const isHoursExpanded = Boolean(expandedHoursIds[item.id]);

            return (
              <article
                key={item.id}
                className={`place-card ${isSelected ? 'is-selected' : ''}`}
              >
                <div className="place-card-media">
                  {item.photoUri ? (
                    <img
                      src={item.photoUri}
                      alt={item.displayName}
                      className="place-photo"
                      loading="lazy"
                    />
                  ) : (
                    <div className="place-photo-fallback" aria-hidden="true">
                      {activeCategory === 'hotels' ? (
                        <Building2 size={24} />
                      ) : activeCategory === 'restaurants' ? (
                        <Utensils size={24} />
                      ) : (
                        <MapPin size={24} />
                      )}
                    </div>
                  )}
                  {item.photoAttributions.length > 0 && item.photoUri && (
                    <div className="photo-attribution">
                      {item.photoAttributions[0].uri ? (
                        <a
                          href={item.photoAttributions[0].uri}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Photo: {item.photoAttributions[0].displayName}
                        </a>
                      ) : (
                        <span>Photo: {item.photoAttributions[0].displayName}</span>
                      )}
                    </div>
                  )}
                </div>

                <div className="place-card-content">
                  <div className="place-card-title-row">
                    <h3 className="place-card-title">{item.displayName}</h3>
                    {item.googleMapsURI && (
                      <a
                        href={item.googleMapsURI}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="maps-link-icon"
                        title="Open in Google Maps"
                        aria-label={`Open ${item.displayName} in Google Maps`}
                      >
                        <ExternalLink size={13} />
                      </a>
                    )}
                  </div>

                  <div className="place-card-meta-row">
                    {item.rating !== null && (
                      <span className="rating-pill">
                        <Star size={12} fill="currentColor" />
                        <strong>{item.rating.toFixed(1)}</strong>
                        {item.userRatingCount !== null && (
                          <span className="rating-count">
                            ({item.userRatingCount.toLocaleString()})
                          </span>
                        )}
                      </span>
                    )}
                    {item.primaryTypeDisplayName && (
                      <span className="type-badge">{item.primaryTypeDisplayName}</span>
                    )}
                    {item.priceLevel && (
                      <span className="price-badge">{item.priceLevel}</span>
                    )}
                  </div>

                  {item.formattedAddress && (
                    <p className="place-address">{item.formattedAddress}</p>
                  )}

                  {todayHours && (
                    <div className="place-hours-box">
                      <button
                        type="button"
                        className="hours-summary-btn"
                        onClick={() => toggleHours(item.id)}
                      >
                        <Clock size={12} />
                        <span>{todayHours}</span>
                      </button>
                      {isHoursExpanded && item.weekdayDescriptions.length > 1 && (
                        <ul className="hours-week-list">
                          {item.weekdayDescriptions.map((line) => (
                            <li key={line}>{line}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  <div className="place-card-actions">
                    <button
                      type="button"
                      className={`add-day-btn ${inDay1 ? 'is-added' : ''}`}
                      style={
                        inDay1
                          ? {
                              backgroundColor: DAY_META.day1.softBg,
                              borderColor: DAY_META.day1.color,
                              color: DAY_META.day1.colorDark,
                            }
                          : undefined
                      }
                      onClick={() => onAddStopToDay('day1', item)}
                    >
                      {inDay1 ? <Check size={13} /> : <Plus size={13} />}
                      <span>Day 1</span>
                    </button>

                    <button
                      type="button"
                      className={`add-day-btn ${inDay2 ? 'is-added' : ''}`}
                      style={
                        inDay2
                          ? {
                              backgroundColor: DAY_META.day2.softBg,
                              borderColor: DAY_META.day2.color,
                              color: DAY_META.day2.colorDark,
                            }
                          : undefined
                      }
                      onClick={() => onAddStopToDay('day2', item)}
                    >
                      {inDay2 ? <Check size={13} /> : <Plus size={13} />}
                      <span>Day 2</span>
                    </button>

                    <button
                      type="button"
                      className={`streetview-btn ${isSelected ? 'is-active' : ''}`}
                      onClick={() => onInspectPlace(item)}
                    >
                      <Camera size={13} />
                      <span>Street View</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}
