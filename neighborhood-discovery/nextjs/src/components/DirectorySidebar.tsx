'use client';

import { useState } from 'react';
import {
  Clock,
  MapPin,
  PlusCircle,
  Scale,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { CATEGORY_META, CORE_CATEGORIES } from '@/lib/constants';
import {
  formatCoords,
  formatPriceLevel,
  getTodayHours,
  haversineDistanceKm,
} from '@/lib/places-utils';
import type {
  CommunitySpot,
  LatLngPoint,
  NormalizedPlace,
  PlaceCategory,
} from '@/types/neighborhood';

interface DirectorySidebarProps {
  places: NormalizedPlace[];
  communitySpots: CommunitySpot[];
  activeCategory: PlaceCategory;
  activeNeighborhoodLabel: string;
  searchCenter: LatLngPoint;
  selectedPlaceId: string | null;
  selectedSpotId: string | null;
  comparedIds: string[];
  isLoading: boolean;
  errorMessage: string | null;
  textQuery: string;
  onCategoryChange: (category: PlaceCategory) => void;
  onTextSearch: (query: string) => void;
  onClearTextSearch: () => void;
  onSelectPlace: (place: NormalizedPlace) => void;
  onToggleCompare: (place: NormalizedPlace) => void;
  onSelectCommunitySpot: (spot: CommunitySpot) => void;
  onDeleteCommunitySpot: (spotId: string) => void;
}

export function DirectorySidebar({
  places,
  communitySpots,
  activeCategory,
  activeNeighborhoodLabel,
  searchCenter,
  selectedPlaceId,
  selectedSpotId,
  comparedIds,
  isLoading,
  errorMessage,
  textQuery,
  onCategoryChange,
  onTextSearch,
  onClearTextSearch,
  onSelectPlace,
  onToggleCompare,
  onSelectCommunitySpot,
  onDeleteCommunitySpot,
}: DirectorySidebarProps) {
  const [draftQuery, setDraftQuery] = useState(textQuery);
  const comparedSet = new Set(comparedIds);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draftQuery.trim();
    if (!trimmed) {
      onClearTextSearch();
      return;
    }
    onTextSearch(trimmed);
  };

  const handleClear = () => {
    setDraftQuery('');
    onClearTextSearch();
  };

  return (
    <aside className="flex h-full min-h-0 w-full shrink-0 flex-col overflow-hidden border-r border-slate-200 bg-white lg:w-[400px]">
      {/* Filter & Status Header */}
      <div className="shrink-0 space-y-3 border-b border-slate-200 bg-slate-50/70 p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Active Radius · 5 km
            </p>
            <h2 className="truncate text-sm font-bold text-slate-900">
              {activeNeighborhoodLabel}
            </h2>
          </div>
          <span className="shrink-0 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-2xs">
            {places.length} {places.length === 1 ? 'place' : 'places'}
          </span>
        </div>

        {/* Venue keyword search (Places API Text Search via /api/places/search) */}
        <form onSubmit={handleSearchSubmit} className="flex items-center gap-1.5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={draftQuery}
              onChange={(e) => setDraftQuery(e.target.value)}
              placeholder="Filter spots (e.g. brunch, modern art, garden)..."
              className="h-9 w-full rounded-lg border border-slate-300 bg-white pr-7 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
            />
            {(draftQuery || textQuery) && (
              <button
                type="button"
                onClick={handleClear}
                aria-label="Clear venue search"
                className="absolute top-1/2 right-2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <button
            type="submit"
            className="h-9 shrink-0 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            Find
          </button>
        </form>

        {/* Category Filter Chips */}
        <div
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label="Filter places by category"
        >
          <button
            type="button"
            id="category-filter-all"
            data-testid="category-filter-all"
            onClick={() => onCategoryChange('all')}
            aria-pressed={activeCategory === 'all'}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
              activeCategory === 'all'
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
            }`}
          >
            All
          </button>

          {CORE_CATEGORIES.map((category) => {
            const meta = CATEGORY_META[category];
            const isActive = activeCategory === category;
            return (
              <button
                key={category}
                type="button"
                id={`category-filter-${category}`}
                data-testid={`category-filter-${category}`}
                onClick={() => onCategoryChange(category)}
                aria-pressed={isActive}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                  isActive
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: meta.color }}
                />
                {meta.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Results & Community Spots */}
      <div
        id="places-results-list"
        data-testid="places-results-list"
        className="custom-scrollbar min-h-0 flex-1 overflow-y-auto p-3 space-y-2.5"
      >
        {errorMessage && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            {errorMessage}
          </div>
        )}

        {isLoading && places.length === 0 && (
          <div className="space-y-2.5">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="animate-pulse rounded-xl border border-slate-200 bg-slate-50 p-3.5"
              >
                <div className="h-4 w-2/3 rounded bg-slate-200" />
                <div className="mt-2 h-3 w-1/2 rounded bg-slate-200" />
                <div className="mt-3 h-3 w-5/6 rounded bg-slate-200" />
              </div>
            ))}
          </div>
        )}

        {!isLoading && places.length === 0 && !errorMessage && (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
            <p className="text-xs font-semibold text-slate-700">
              No places matched this filter within 5 km.
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Try switching to All categories or choosing another Central London neighborhood.
            </p>
          </div>
        )}

        {places.map((place) => {
          const meta = CATEGORY_META[place.category];
          const isSelected = place.id === selectedPlaceId;
          const isCompared = comparedSet.has(place.id);
          const distanceKm = haversineDistanceKm(searchCenter, place.location);

          return (
            <article
              key={place.id}
              data-testid={`place-card-${place.id}`}
              className={`rounded-xl border p-3.5 transition ${
                isSelected
                  ? 'border-slate-900 bg-slate-50/90 ring-1 ring-slate-900'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-xs'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onSelectPlace(place)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase ${meta.badgeBg} ${meta.badgeText}`}
                    >
                      {meta.singular}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500">
                      {formatPriceLevel(place.priceLevel)}
                    </span>
                    <span className="text-[11px] text-slate-400">·</span>
                    <span className="text-[11px] font-medium text-slate-500">
                      {distanceKm.toFixed(1)} km
                    </span>
                  </div>
                  <h3 className="mt-1.5 truncate text-sm font-bold text-slate-900 hover:underline">
                    {place.displayName}
                  </h3>
                </button>

                {place.rating !== null && (
                  <div className="flex shrink-0 items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 text-xs font-bold text-amber-900">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                    <span>{place.rating.toFixed(1)}</span>
                    {place.userRatingCount !== null && (
                      <span className="text-[10px] font-medium text-amber-700">
                        ({place.userRatingCount.toLocaleString()})
                      </span>
                    )}
                  </div>
                )}
              </div>

              <p className="mt-1.5 flex items-start gap-1.5 text-xs text-slate-600">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span className="line-clamp-1">{place.formattedAddress}</span>
              </p>

              <p className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500">
                <Clock className="h-3 w-3 shrink-0 text-slate-400" />
                <span className="truncate">
                  {getTodayHours(place.weekdayDescriptions)}
                </span>
              </p>

              <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                <button
                  type="button"
                  onClick={() => onToggleCompare(place)}
                  disabled={!isCompared && comparedIds.length >= 3}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                    isCompared
                      ? 'border-indigo-300 bg-indigo-50 text-indigo-800'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45'
                  }`}
                >
                  <Scale className="h-3 w-3" />
                  {isCompared ? 'In Compare' : 'Compare'}
                </button>

                <button
                  type="button"
                  onClick={() => onSelectPlace(place)}
                  className="inline-flex items-center rounded-lg bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-800 transition hover:bg-slate-200"
                >
                  Inspect Details →
                </button>
              </div>
            </article>
          );
        })}

        {/* Session-Scoped Community Spots */}
        <section className="mt-4 rounded-xl border border-rose-200/80 bg-rose-50/40 p-3">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-rose-900 uppercase">
              <PlusCircle className="h-3.5 w-3.5 text-rose-600" />
              Community Spots ({communitySpots.length})
            </h3>
            <span className="text-[10px] font-medium text-rose-700">
              Session pins
            </span>
          </div>

          {communitySpots.length === 0 ? (
            <p className="mt-2 text-[11px] leading-relaxed text-slate-600">
              Click anywhere on the London map to reverse-geocode a street address and pin a custom neighborhood spot.
            </p>
          ) : (
            <ul className="mt-2.5 space-y-2">
              {communitySpots.map((spot) => {
                const isSelected = spot.id === selectedSpotId;
                return (
                  <li
                    key={spot.id}
                    className={`rounded-lg border p-2.5 transition ${
                      isSelected
                        ? 'border-rose-500 bg-white shadow-xs'
                        : 'border-rose-200/70 bg-white/90 hover:border-rose-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectCommunitySpot(spot)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate text-xs font-bold text-slate-900">
                          ★ {spot.name}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-slate-600">
                          {spot.address}
                        </p>
                        {spot.note && (
                          <p className="mt-1 line-clamp-2 text-[11px] text-slate-700">
                            {spot.note}
                          </p>
                        )}
                        <p className="mt-1 font-mono text-[10px] text-slate-400">
                          {formatCoords(spot.location.lat, spot.location.lng)}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCommunitySpot(spot.id)}
                        aria-label={`Remove ${spot.name}`}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </aside>
  );
}
