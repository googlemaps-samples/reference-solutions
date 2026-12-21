'use client';

import { useState } from 'react';
import {
  Clock,
  ExternalLink,
  Globe,
  MapPin,
  MessageSquareQuote,
  Navigation,
  Phone,
  Pin,
  Scale,
  Star,
  X,
} from 'lucide-react';
import { CATEGORY_META, CORE_CATEGORIES } from '@/lib/constants';
import { formatCoords, formatPriceLevelLabel } from '@/lib/places-utils';
import type {
  CommunitySpot,
  CoreCategory,
  GeocodeResult,
  LatLngPoint,
  NormalizedPlace,
} from '@/types/neighborhood';

interface PlaceDetailsDrawerProps {
  selectedPlace: NormalizedPlace | null;
  isLoadingDetails: boolean;
  isCompared: boolean;
  compareFull: boolean;
  reverseGeocodeState: {
    location: LatLngPoint;
    isLoading: boolean;
    result: GeocodeResult | null;
    error: string | null;
  } | null;
  selectedCommunitySpot: CommunitySpot | null;
  onClose: () => void;
  onToggleCompare: (place: NormalizedPlace) => void;
  onSaveCommunitySpot: (spot: {
    name: string;
    note: string;
    category: CoreCategory;
    address: string;
    location: LatLngPoint;
  }) => void;
}

export function PlaceDetailsDrawer({
  selectedPlace,
  isLoadingDetails,
  isCompared,
  compareFull,
  reverseGeocodeState,
  selectedCommunitySpot,
  onClose,
  onToggleCompare,
  onSaveCommunitySpot,
}: PlaceDetailsDrawerProps) {
  const [showPinForm, setShowPinForm] = useState(false);
  const [spotName, setSpotName] = useState('');
  const [spotNote, setSpotNote] = useState('');
  const [spotCategory, setSpotCategory] = useState<CoreCategory>('cafe');

  if (!selectedPlace && !reverseGeocodeState && !selectedCommunitySpot) {
    return null;
  }

  // Mode 1: Reverse-Geocode Map-Click Inspector + Community Spot Pin Form
  if (reverseGeocodeState) {
    const resolvedAddress =
      reverseGeocodeState.result?.formatted_address ??
      formatCoords(reverseGeocodeState.location.lat, reverseGeocodeState.location.lng);

    const handleSave = (e: React.FormEvent) => {
      e.preventDefault();
      const trimmedName = spotName.trim();
      if (!trimmedName) return;
      onSaveCommunitySpot({
        name: trimmedName,
        note: spotNote.trim(),
        category: spotCategory,
        address: resolvedAddress,
        location: reverseGeocodeState.location,
      });
      setSpotName('');
      setSpotNote('');
      setShowPinForm(false);
    };

    return (
      <section
        id="reverse-geocode-inspector"
        data-testid="reverse-geocode-inspector"
        aria-label="Reverse Geocode Location Inspector"
        className="custom-scrollbar absolute top-3 right-3 z-20 flex max-h-[calc(100%-24px)] w-[370px] max-w-[calc(100vw-24px)] flex-col overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-start justify-between gap-2 border-b border-slate-100 bg-sky-50/70 p-4">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold tracking-wide text-sky-900 uppercase">
              <Navigation className="h-3 w-3" />
              Reverse Geocoded Spot
            </span>
            <h2 className="mt-1.5 text-sm font-bold text-slate-900">
              Map Click Location Inspector
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-4">
          {reverseGeocodeState.isLoading ? (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="h-3 w-28 animate-pulse rounded bg-slate-200" />
              <div className="h-4 w-full animate-pulse rounded bg-slate-200" />
            </div>
          ) : reverseGeocodeState.error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              {reverseGeocodeState.error}
            </div>
          ) : (
            <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <div>
                <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                  Street Address
                </p>
                <p className="mt-0.5 text-xs font-semibold leading-relaxed text-slate-900">
                  {resolvedAddress}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 border-t border-slate-200/80 pt-2.5">
                <div>
                  <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                    Coordinates
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] font-medium text-slate-800">
                    {formatCoords(
                      reverseGeocodeState.location.lat,
                      reverseGeocodeState.location.lng
                    )}
                  </p>
                </div>
                {reverseGeocodeState.result?.plus_code?.compound_code && (
                  <div>
                    <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                      Plus Code
                    </p>
                    <p className="mt-0.5 truncate font-mono text-[11px] font-medium text-slate-800">
                      {reverseGeocodeState.result.plus_code.compound_code}
                    </p>
                  </div>
                )}
              </div>
              {reverseGeocodeState.result?.place_id && (
                <div className="border-t border-slate-200/80 pt-2">
                  <p className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                    Place ID
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[10px] text-slate-600">
                    {reverseGeocodeState.result.place_id}
                  </p>
                </div>
              )}
            </div>
          )}

          {!showPinForm ? (
            <button
              type="button"
              id="pin-community-spot-button"
              data-testid="pin-community-spot-button"
              onClick={() => setShowPinForm(true)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-rose-700"
            >
              <Pin className="h-3.5 w-3.5" />
              Pin as Community Spot
            </button>
          ) : (
            <form
              onSubmit={handleSave}
              className="space-y-3 rounded-xl border border-rose-200 bg-rose-50/40 p-3.5"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-rose-950">
                  New Community Spot
                </h3>
                <button
                  type="button"
                  onClick={() => setShowPinForm(false)}
                  className="text-[11px] font-medium text-slate-500 hover:text-slate-800"
                >
                  Cancel
                </button>
              </div>

              <div>
                <label
                  htmlFor="community-spot-name-input"
                  className="block text-[11px] font-semibold text-slate-700"
                >
                  Spot Name *
                </label>
                <input
                  id="community-spot-name-input"
                  data-testid="community-spot-name-input"
                  type="text"
                  required
                  value={spotName}
                  onChange={(e) => setSpotName(e.target.value)}
                  placeholder="e.g. Hidden Courtyard Bench"
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <span className="block text-[11px] font-semibold text-slate-700">
                  Category
                </span>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {CORE_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSpotCategory(cat)}
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${
                        spotCategory === cat
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {CATEGORY_META[cat].singular}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="community-spot-note-input"
                  className="block text-[11px] font-semibold text-slate-700"
                >
                  Community Note
                </label>
                <textarea
                  id="community-spot-note-input"
                  data-testid="community-spot-note-input"
                  rows={2}
                  value={spotNote}
                  onChange={(e) => setSpotNote(e.target.value)}
                  placeholder="Quiet terrace, great espresso, weekend market..."
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                id="save-community-spot-button"
                data-testid="save-community-spot-button"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white transition hover:bg-slate-800"
              >
                <Pin className="h-3.5 w-3.5" />
                Save Community Spot
              </button>
            </form>
          )}
        </div>
      </section>
    );
  }

  // Mode 2: Inspecting a pinned Community Spot
  if (selectedCommunitySpot && !selectedPlace) {
    const meta = CATEGORY_META[selectedCommunitySpot.category];
    return (
      <section
        id="place-details-drawer"
        data-testid="place-details-drawer"
        aria-label="Community Spot Details"
        className="custom-scrollbar absolute top-3 right-3 z-20 flex max-h-[calc(100%-24px)] w-[370px] max-w-[calc(100vw-24px)] flex-col overflow-y-auto rounded-2xl border border-rose-200 bg-white shadow-xl"
      >
        <div className="flex items-start justify-between gap-2 border-b border-rose-100 bg-rose-50/70 p-4">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold tracking-wide text-rose-900 uppercase">
              ★ Community Spot · {meta.singular}
            </span>
            <h2 className="mt-1.5 text-base font-bold text-slate-900">
              {selectedCommunitySpot.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details drawer"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 p-4 text-xs text-slate-700">
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
            <span>{selectedCommunitySpot.address}</span>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 font-mono text-[11px] text-slate-700">
            {formatCoords(
              selectedCommunitySpot.location.lat,
              selectedCommunitySpot.location.lng
            )}
          </div>
          {selectedCommunitySpot.note && (
            <div className="rounded-xl border border-rose-100 bg-rose-50/40 p-3 text-xs leading-relaxed text-slate-800">
              {selectedCommunitySpot.note}
            </div>
          )}
        </div>
      </section>
    );
  }

  // Mode 3: Google Maps Place Details Drawer
  if (!selectedPlace) return null;

  const meta = CATEGORY_META[selectedPlace.category];
  const heroPhoto = selectedPlace.photos[0];

  return (
    <aside
      id="place-details-drawer"
      data-testid="place-details-drawer"
      aria-label="Place Details Drawer"
      className="custom-scrollbar absolute top-3 right-3 z-20 flex max-h-[calc(100%-24px)] w-[390px] max-w-[calc(100vw-24px)] flex-col overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl"
    >
      {/* Hero Photo */}
      <div className="relative h-40 w-full shrink-0 overflow-hidden bg-slate-100">
        {heroPhoto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/api/places/photo?name=${encodeURIComponent(heroPhoto.name)}&maxWidthPx=720`}
            alt={selectedPlace.displayName}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-xs font-medium text-slate-500">
            {meta.singular} · Central London
          </div>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close place details drawer"
          className="absolute top-3 right-3 rounded-full bg-white/95 p-1.5 text-slate-700 shadow-sm transition hover:bg-white"
        >
          <X className="h-4 w-4" />
        </button>
        <span
          className={`absolute bottom-3 left-3 inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold shadow-xs ${meta.badgeBg} ${meta.badgeText}`}
        >
          {selectedPlace.primaryTypeLabel}
        </span>
      </div>

      {/* Main Details */}
      <div className="space-y-4 p-4">
        <div>
          <h2 className="text-base font-bold leading-snug text-slate-900">
            {selectedPlace.displayName}
          </h2>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            {selectedPlace.rating !== null && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-900">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                {selectedPlace.rating.toFixed(1)}
                {selectedPlace.userRatingCount !== null && (
                  <span className="font-medium text-amber-700">
                    ({selectedPlace.userRatingCount.toLocaleString()} reviews)
                  </span>
                )}
              </span>
            )}
            <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700">
              {formatPriceLevelLabel(selectedPlace.priceLevel)}
            </span>
          </div>
        </div>

        {/* Action Row */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            id="drawer-compare-button"
            data-testid="drawer-compare-button"
            onClick={() => onToggleCompare(selectedPlace)}
            disabled={!isCompared && compareFull}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
              isCompared
                ? 'border-indigo-300 bg-indigo-50 text-indigo-800'
                : 'border-slate-900 bg-slate-900 text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-45'
            }`}
          >
            <Scale className="h-3.5 w-3.5" />
            {isCompared
              ? 'Remove from Compare'
              : compareFull
                ? 'Compare Full (3/3)'
                : 'Add to Compare'}
          </button>

          {selectedPlace.googleMapsUri && (
            <a
              href={selectedPlace.googleMapsUri}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Maps
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>

        {/* Address, Phone, Website */}
        <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-700">
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span>{selectedPlace.formattedAddress}</span>
          </div>
          {selectedPlace.internationalPhoneNumber && (
            <div className="flex items-center gap-2">
              <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span>{selectedPlace.internationalPhoneNumber}</span>
            </div>
          )}
          {selectedPlace.websiteUri && (
            <div className="flex items-center gap-2">
              <Globe className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <a
                href={selectedPlace.websiteUri}
                target="_blank"
                rel="noopener noreferrer"
                className="truncate font-medium text-indigo-700 hover:underline"
              >
                {selectedPlace.websiteUri.replace(/^https?:\/\//, '')}
              </a>
            </div>
          )}
        </div>

        {/* Opening Hours */}
        <div className="rounded-xl border border-slate-200 p-3">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <Clock className="h-3.5 w-3.5 text-slate-500" />
              Opening Hours
            </h3>
            {selectedPlace.openNow !== null && (
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  selectedPlace.openNow
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {selectedPlace.openNow ? 'Open now' : 'Closed'}
              </span>
            )}
          </div>
          {selectedPlace.weekdayDescriptions.length > 0 ? (
            <ul className="mt-2 space-y-1 text-[11px] text-slate-600">
              {selectedPlace.weekdayDescriptions.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-1.5 text-[11px] text-slate-500">
              Opening hours not provided by this venue.
            </p>
          )}
        </div>

        {/* Live Customer Reviews */}
        <div className="space-y-2.5">
          <h3 className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
            <MessageSquareQuote className="h-3.5 w-3.5 text-slate-500" />
            Recent Google Maps Reviews
          </h3>

          {isLoadingDetails && selectedPlace.reviews.length === 0 ? (
            <div className="space-y-2">
              {[1, 2].map((i) => (
                <div
                  key={i}
                  className="animate-pulse rounded-xl border border-slate-200 bg-slate-50 p-3"
                >
                  <div className="h-3 w-1/3 rounded bg-slate-200" />
                  <div className="mt-2 h-3 w-full rounded bg-slate-200" />
                  <div className="mt-1 h-3 w-4/5 rounded bg-slate-200" />
                </div>
              ))}
            </div>
          ) : selectedPlace.reviews.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 p-3 text-[11px] text-slate-500">
              No written reviews returned for this place.
            </p>
          ) : (
            <div className="space-y-2">
              {selectedPlace.reviews.map((review) => (
                <div
                  key={review.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/50 p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-slate-900">
                      {review.authorName}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-bold text-amber-700">
                      <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                      {review.rating.toFixed(1)}
                    </span>
                  </div>
                  {review.relativeTime && (
                    <p className="text-[10px] text-slate-400">
                      {review.relativeTime}
                    </p>
                  )}
                  {review.text && (
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
                      {review.text}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
