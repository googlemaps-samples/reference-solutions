'use client';

import { Clock, MapPin, Scale, Star, Trash2, X } from 'lucide-react';
import { CATEGORY_META } from '@/lib/constants';
import { formatPriceLevelLabel, getTodayHours } from '@/lib/places-utils';
import type { NormalizedPlace } from '@/types/neighborhood';

interface ComparisonPanelProps {
  places: NormalizedPlace[];
  isOpen: boolean;
  onClose: () => void;
  onRemovePlace: (placeId: string) => void;
  onClearAll: () => void;
  onInspectPlace: (place: NormalizedPlace) => void;
}

export function ComparisonPanel({
  places,
  isOpen,
  onClose,
  onRemovePlace,
  onClearAll,
  onInspectPlace,
}: ComparisonPanelProps) {
  if (!isOpen) return null;

  return (
    <section
      id="comparison-panel"
      data-testid="comparison-panel"
      aria-label="Side-by-Side Place Comparison"
      className="custom-scrollbar absolute right-3 bottom-3 left-3 z-30 max-h-[44%] overflow-y-auto rounded-2xl border border-slate-300 bg-white/98 p-4 shadow-2xl backdrop-blur-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2">
          <div className="rounded-lg bg-slate-900 p-1.5 text-amber-400">
            <Scale className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Side-by-Side Comparison ({places.length}/3)
            </h2>
            <p className="text-[11px] text-slate-500">
              Compare live ratings, price levels, opening hours, and street addresses.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {places.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <Trash2 className="h-3 w-3" />
              Clear all
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison panel"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {places.length === 0 ? (
        <div className="py-6 text-center text-xs text-slate-500">
          Select up to 3 places using the <strong>Compare</strong> button on directory cards or inside the details drawer.
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
          {places.map((place) => {
            const meta = CATEGORY_META[place.category];
            return (
              <div
                key={place.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span
                        className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase ${meta.badgeBg} ${meta.badgeText}`}
                      >
                        {meta.singular}
                      </span>
                      <h3 className="mt-1 truncate text-sm font-bold text-slate-900">
                        {place.displayName}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemovePlace(place.id)}
                      aria-label={`Remove ${place.displayName} from comparison`}
                      className="rounded p-1 text-slate-400 hover:bg-white hover:text-rose-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <dl className="space-y-1.5 border-t border-slate-200/80 pt-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-slate-500">Rating</dt>
                      <dd className="flex items-center gap-1 font-bold text-amber-900">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                        {place.rating !== null ? place.rating.toFixed(1) : '—'}
                        {place.userRatingCount !== null && (
                          <span className="font-normal text-slate-500">
                            ({place.userRatingCount.toLocaleString()})
                          </span>
                        )}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <dt className="text-slate-500">Price Level</dt>
                      <dd className="font-semibold text-slate-800">
                        {formatPriceLevelLabel(place.priceLevel)}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <dt className="flex items-center gap-1 text-slate-500">
                        <Clock className="h-3 w-3" />
                        Today
                      </dt>
                      <dd className="text-right font-medium text-slate-800">
                        {getTodayHours(place.weekdayDescriptions)}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-2">
                      <dt className="flex items-center gap-1 text-slate-500">
                        <MapPin className="h-3 w-3" />
                        Address
                      </dt>
                      <dd className="line-clamp-2 text-right text-[11px] text-slate-600">
                        {place.formattedAddress}
                      </dd>
                    </div>
                  </dl>
                </div>

                <button
                  type="button"
                  onClick={() => onInspectPlace(place)}
                  className="mt-3 w-full rounded-lg border border-slate-300 bg-white py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-100"
                >
                  Open Full Details &amp; Reviews
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
