import { useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { Clock, Compass, Globe } from 'lucide-react';
import { DESTINATION_PRESETS, GMP_ATTRIBUTION_ID } from '../data/presets';
import {
  formatDestinationClock,
  formatUtcOffset
} from '../services/timezoneService';
import type {
  ActiveDestination,
  DestinationPreset,
  TimeZoneInfo
} from '../types/itinerary';

interface TopHeaderProps {
  destination: ActiveDestination;
  selectedPresetId: string;
  timezoneInfo: TimeZoneInfo;
  hasApiKey: boolean;
  onSelectPreset: (preset: DestinationPreset) => void;
  onSelectAutocompletePlace: (place: google.maps.places.Place) => void;
}

export function TopHeader({
  destination,
  selectedPresetId,
  timezoneInfo,
  hasApiKey,
  onSelectPreset,
  onSelectAutocompletePlace
}: TopHeaderProps) {
  const placesLib = useMapsLibrary('places');
  const autocompleteHostRef = useRef<HTMLDivElement | null>(null);
  const onSelectRef = useRef(onSelectAutocompletePlace);
  onSelectRef.current = onSelectAutocompletePlace;

  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!hasApiKey || !placesLib || !autocompleteHostRef.current) {
      return;
    }

    const host = autocompleteHostRef.current;
    host.replaceChildren();

    const element = new placesLib.PlaceAutocompleteElement({
      requestedLanguage: 'en',
      internalUsageAttributionIds: [GMP_ATTRIBUTION_ID]
    });
    element.placeholder = 'Search a city, landmark, or hotel...';
    element.style.width = '100%';
    element.style.setProperty('color-scheme', 'light');

    const handleSelect = async (
      event: google.maps.places.PlacePredictionSelectEvent
    ) => {
      try {
        const place = event.placePrediction.toPlace();
        await place.fetchFields({
          fields: [
            'id',
            'displayName',
            'formattedAddress',
            'location',
            'viewport',
            'rating',
            'userRatingCount',
            'regularOpeningHours',
            'photos',
            'primaryTypeDisplayName',
            'priceLevel',
            'googleMapsURI',
            'utcOffsetMinutes'
          ]
        });
        onSelectRef.current(place);
      } catch {
        // Ignore transient fetch cancellation
      }
    };

    element.addEventListener('gmp-select', handleSelect);
    host.appendChild(element);

    return () => {
      element.removeEventListener('gmp-select', handleSelect);
      host.replaceChildren();
    };
  }, [hasApiKey, placesLib]);

  const { timeText, dateText } = formatDestinationClock(nowMs, timezoneInfo);
  const utcOffsetLabel = formatUtcOffset(timezoneInfo.totalOffsetMinutes);

  return (
    <header className="top-header">
      <div className="brand-block">
        <div className="brand-icon" aria-hidden="true">
          <Compass size={20} />
        </div>
        <div className="brand-copy">
          <h1 className="brand-title">TripPulse Planner</h1>
          <span className="brand-subtitle">
            Multi-Day Itinerary · Places · Time Zone Hub
          </span>
        </div>
      </div>

      <div className="header-controls">
        <div
          className="autocomplete-shell"
          data-testid="destination-search-input"
        >
          {hasApiKey ? (
            <div ref={autocompleteHostRef} className="autocomplete-mount" />
          ) : (
            <input
              type="text"
              className="fallback-search-input"
              disabled
              placeholder="Add VITE_GOOGLE_MAPS_API_KEY in .env.local to search..."
              aria-label="Destination search"
            />
          )}
        </div>

        <div className="preset-select-wrap">
          <Globe size={15} className="preset-select-icon" aria-hidden="true" />
          <select
            data-testid="destination-quick-select"
            className="preset-select"
            aria-label="Quick destination selector"
            value={selectedPresetId}
            onChange={(e) => {
              const found = DESTINATION_PRESETS.find(
                (p) => p.id === e.target.value
              );
              if (found) {
                onSelectPreset(found);
              }
            }}
          >
            {selectedPresetId === 'custom' && (
              <option value="custom">{destination.name}</option>
            )}
            {DESTINATION_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.name}, {preset.country}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div
        className="timezone-hub"
        data-testid="timezone-hub"
        title={
          timezoneInfo.source === 'timezone-api'
            ? `Time Zone API (${timezoneInfo.timeZoneId})`
            : 'Destination UTC Offset'
        }
      >
        <div className="tz-clock-row">
          <Clock size={14} className="tz-icon" aria-hidden="true" />
          <span className="tz-time">{timeText}</span>
          <span className="tz-offset-badge">{utcOffsetLabel}</span>
        </div>
        <div className="tz-meta-row">
          <span className="tz-city">{destination.name}</span>
          <span aria-hidden="true">·</span>
          <span className="tz-date">{dateText}</span>
          <span aria-hidden="true">·</span>
          <span className="tz-name">{timezoneInfo.timeZoneName}</span>
        </div>
      </div>
    </header>
  );
}
