import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { Clock, Compass, Globe2 } from 'lucide-react';
import { ATTRIBUTION_IDS, DESTINATION_PRESETS } from '../constants/maps';
import { PLACE_DISCOVERY_FIELDS, placeToCardItem } from '../services/placesService';
import { formatDestinationClock, formatUtcOffset } from '../services/timezoneService';
import type { DestinationPreset, PlaceCardItem, TimeZoneInfo } from '../types/itinerary';

const AUTOCOMPLETE_STYLE: CSSProperties = {
  colorScheme: 'light',
  width: '100%',
};

interface HeaderBarProps {
  activeDestination: DestinationPreset;
  timeZoneInfo: TimeZoneInfo;
  isLoadingDestination: boolean;
  onSelectPreset: (preset: DestinationPreset) => void;
  onSelectPlaceDestination: (placeItem: PlaceCardItem) => void;
}

export function HeaderBar({
  activeDestination,
  timeZoneInfo,
  isLoadingDestination,
  onSelectPreset,
  onSelectPlaceDestination,
}: HeaderBarProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timerId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timerId);
  }, []);

  const handleAutocompleteSelect = useCallback(
    async (event: google.maps.places.PlaceAutocompleteElementEventMap['gmp-select']) => {
      try {
        const place = event.placePrediction.toPlace();
        await place.fetchFields({
          fields: PLACE_DISCOVERY_FIELDS,
        });
        const card = placeToCardItem(place, 'attractions');
        if (card) {
          onSelectPlaceDestination(card);
        }
      } catch {
        // Ignore transient autocomplete selection errors gracefully
      }
    },
    [onSelectPlaceDestination],
  );

  const handlePresetChange = useCallback(
    (event: React.ChangeEvent<HTMLSelectElement>) => {
      const preset = DESTINATION_PRESETS.find((item) => item.id === event.target.value);
      if (preset) {
        onSelectPreset(preset);
      }
    },
    [onSelectPreset],
  );

  const { timeText, dateText } = formatDestinationClock(nowMs, timeZoneInfo);
  const utcBadge = formatUtcOffset(timeZoneInfo.totalOffsetMinutes);

  return (
    <header className="app-header">
      <div className="header-brand">
        <div className="brand-mark" aria-hidden="true">
          <Compass size={20} />
        </div>
        <div className="brand-copy">
          <h1 className="brand-title">TripCraft Itinerary Hub</h1>
          <span className="brand-subtitle">
            {activeDestination.countryLabel}
            {isLoadingDestination ? ' · Syncing places...' : ''}
          </span>
        </div>
      </div>

      <div className="header-search-group">
        <div className="autocomplete-wrap" data-testid="destination-search-input">
          <gmp-place-autocomplete
            placeholder="Search destination city or landmark..."
            internalUsageAttributionIds={ATTRIBUTION_IDS}
            style={AUTOCOMPLETE_STYLE}
            ongmp-select={handleAutocompleteSelect}
          />
        </div>

        <label className="quick-select-wrap" aria-label="Quick destination selector">
          <Globe2 size={15} className="quick-select-icon" />
          <select
            data-testid="destination-quick-select"
            className="quick-select"
            value={
              DESTINATION_PRESETS.some((p) => p.id === activeDestination.id)
                ? activeDestination.id
                : 'custom'
            }
            onChange={handlePresetChange}
          >
            {DESTINATION_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.name}
              </option>
            ))}
            {!DESTINATION_PRESETS.some((p) => p.id === activeDestination.id) && (
              <option value="custom">{activeDestination.name}</option>
            )}
          </select>
        </label>
      </div>

      <div
        className="timezone-hub"
        data-testid="timezone-hub"
        title={`Source: ${timeZoneInfo.source === 'timezone-api' ? 'Google Time Zone API' : 'Place UTC Offset'}`}
      >
        <Clock size={16} className="tz-icon" />
        <div className="tz-clock-block">
          <span className="tz-time">{timeText}</span>
          <span className="tz-date">{dateText}</span>
        </div>
        <div className="tz-meta-block">
          <span className="tz-name">{timeZoneInfo.timeZoneName}</span>
          <span className="tz-offset-badge">{utcBadge}</span>
        </div>
      </div>
    </header>
  );
}
