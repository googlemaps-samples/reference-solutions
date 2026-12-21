'use client';

import { MapsLibraryLoader, type LibraryName } from '@googlemaps/react';
import { useCallback } from 'react';
import { DALLAS_CENTER } from '@/lib/fleet-data';
import type { LogisticsHub } from '@/lib/types';
import { MapsErrorBoundary } from './MapsErrorBoundary';

export const MAP_LIBRARIES: LibraryName[] = [
  'core',
  'maps',
  'marker',
  'places',
  'routes',
  'geometry',
];

export const ATTRIBUTION_IDS = ['gmp_git_agentsamples_v1.0.0'];

const DALLAS_LOCATION_BIAS: google.maps.places.LocationBias = {
  center: DALLAS_CENTER,
  radius: 45000,
};

const AUTOCOMPLETE_STYLE: React.CSSProperties = {
  colorScheme: 'light',
  width: '100%',
  display: 'block',
};

interface HubAutocompleteInnerProps {
  onSelectHub: (hub: LogisticsHub) => void;
}

function HubAutocompleteInner({ onSelectHub }: HubAutocompleteInnerProps) {
  const handlePlaceSelect = useCallback(
    async (
      event: google.maps.places.PlaceAutocompleteElementEventMap['gmp-select']
    ) => {
      try {
        const place = event.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['id', 'displayName', 'formattedAddress', 'location'],
        });

        const loc = place.location;
        if (!loc) return;

        onSelectHub({
          id: place.id ?? `ac-${Date.now()}`,
          name: place.displayName ?? 'Selected Dallas Hub',
          address: place.formattedAddress ?? 'Dallas, TX',
          location: { lat: loc.lat(), lng: loc.lng() },
          role: 'stop',
          source: 'autocomplete',
        });
      } catch {
        // Ignore transient fetchFields cancellation
      }
    },
    [onSelectHub]
  );

  return (
    <gmp-place-autocomplete
      placeholder="Add or jump to Dallas hub..."
      locationBias={DALLAS_LOCATION_BIAS}
      internalUsageAttributionIds={ATTRIBUTION_IDS}
      style={AUTOCOMPLETE_STYLE}
      ongmp-select={handlePlaceSelect}
    />
  );
}

interface HubAutocompleteProps {
  hasApiKey: boolean;
  onSelectHub: (hub: LogisticsHub) => void;
}

export function HubAutocomplete({ hasApiKey, onSelectHub }: HubAutocompleteProps) {
  if (!hasApiKey) {
    return (
      <div className="autocomplete-shell" data-testid="place-autocomplete-container">
        <input
          type="text"
          className="autocomplete-placeholder-input"
          placeholder="Configure API key to search Dallas hubs..."
          disabled
          aria-label="Dallas hub search"
        />
      </div>
    );
  }

  return (
    <div className="autocomplete-shell" data-testid="place-autocomplete-container">
      <MapsErrorBoundary compact>
        <MapsLibraryLoader
          libraries={MAP_LIBRARIES}
          fallback={
            <input
              type="text"
              className="autocomplete-placeholder-input"
              placeholder="Loading Dallas hub search..."
              disabled
              aria-label="Loading Dallas hub search"
            />
          }
        >
          <HubAutocompleteInner onSelectHub={onSelectHub} />
        </MapsLibraryLoader>
      </MapsErrorBoundary>
    </div>
  );
}
