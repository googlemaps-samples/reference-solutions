import { useCallback } from 'react';
import {
  ArrowUpDown,
  Bike,
  Car,
  Footprints,
  TrainFront,
  Leaf,
  RouteOff,
  Receipt,
  AlertTriangle,
  MapPin,
  Flag,
} from 'lucide-react';
import {
  ATTRIBUTION_IDS,
  DENVER_BOULDER_BOUNDS,
  INCLUDED_REGION_CODES,
  MODE_META,
  TRAVEL_MODES_ORDER,
} from '../constants/maps';
import type {
  ModeRoutesResult,
  PlaceEndpoint,
  RouteModifiersState,
  TravelModeKey,
} from '../types/routing';

interface SidebarControlsProps {
  origin: PlaceEndpoint | null;
  destination: PlaceEndpoint | null;
  isResolvingEndpoints: boolean;
  activeMode: TravelModeKey;
  modifiers: RouteModifiersState;
  modeResults: Record<TravelModeKey, ModeRoutesResult>;
  selectedRouteIndex: number;
  onOriginChange: (endpoint: PlaceEndpoint) => void;
  onDestinationChange: (endpoint: PlaceEndpoint) => void;
  onSwapLocations: () => void;
  onModeChange: (mode: TravelModeKey) => void;
  onToggleModifier: (key: keyof RouteModifiersState) => void;
  onSelectRoute: (index: number) => void;
}

const MODE_ICON_MAP: Record<TravelModeKey, typeof Car> = {
  DRIVING: Car,
  BICYCLING: Bike,
  WALKING: Footprints,
  TRANSIT: TrainFront,
};

const AUTOCOMPLETE_STYLE: React.CSSProperties = {
  colorScheme: 'light',
  width: '100%',
  display: 'block',
};

export function SidebarControls({
  origin,
  destination,
  isResolvingEndpoints,
  activeMode,
  modifiers,
  modeResults,
  selectedRouteIndex,
  onOriginChange,
  onDestinationChange,
  onSwapLocations,
  onModeChange,
  onToggleModifier,
  onSelectRoute,
}: SidebarControlsProps) {
  const handleOriginSelect = useCallback(
    async (
      event: google.maps.places.PlaceAutocompleteElementEventMap['gmp-select'],
    ) => {
      if (!event.placePrediction) return;
      const place = event.placePrediction.toPlace();
      await place.fetchFields({
        fields: ['id', 'displayName', 'formattedAddress', 'location'],
      });
      if (!place.location) return;
      onOriginChange({
        id: place.id,
        name: place.displayName ?? place.formattedAddress ?? 'Selected Origin',
        address: place.formattedAddress ?? '',
        location: {
          lat: place.location.lat(),
          lng: place.location.lng(),
        },
      });
    },
    [onOriginChange],
  );

  const handleDestinationSelect = useCallback(
    async (
      event: google.maps.places.PlaceAutocompleteElementEventMap['gmp-select'],
    ) => {
      if (!event.placePrediction) return;
      const place = event.placePrediction.toPlace();
      await place.fetchFields({
        fields: ['id', 'displayName', 'formattedAddress', 'location'],
      });
      if (!place.location) return;
      onDestinationChange({
        id: place.id,
        name:
          place.displayName ??
          place.formattedAddress ??
          'Selected Destination',
        address: place.formattedAddress ?? '',
        location: {
          lat: place.location.lat(),
          lng: place.location.lng(),
        },
      });
    },
    [onDestinationChange],
  );

  const activeModeResult = modeResults[activeMode];
  const activeRoutes = activeModeResult.routes;

  return (
    <aside className="sidebar-panel" aria-label="Route planning controls">
      <section className="sidebar-section">
        <div className="section-header-row">
          <h2 className="section-title">Corridor Endpoints</h2>
          <button
            id="swap-locations-btn"
            data-testid="swap-locations-btn"
            type="button"
            className="icon-action-btn"
            onClick={onSwapLocations}
            disabled={!origin || !destination}
            title="Swap origin and destination"
            aria-label="Swap origin and destination"
          >
            <ArrowUpDown size={14} />
            <span>Swap</span>
          </button>
        </div>

        <div className="endpoint-card">
          <div className="endpoint-label-row">
            <span className="endpoint-dot endpoint-dot-origin" aria-hidden="true">
              <MapPin size={12} />
            </span>
            <span className="endpoint-label">Origin</span>
            {origin ? (
              <span className="endpoint-chip" title={origin.address}>
                {origin.name}
              </span>
            ) : (
              <span className="endpoint-chip endpoint-chip-loading">
                {isResolvingEndpoints ? 'Resolving Denver Union Station...' : 'Not set'}
              </span>
            )}
          </div>
          <div className="autocomplete-shell">
            <gmp-place-autocomplete
              id="origin-autocomplete-input"
              data-testid="origin-autocomplete-input"
              placeholder={
                origin
                  ? `${origin.name} (search to change)`
                  : 'Search origin in Denver / Boulder...'
              }
              locationBias={DENVER_BOULDER_BOUNDS}
              includedRegionCodes={INCLUDED_REGION_CODES}
              internalUsageAttributionIds={ATTRIBUTION_IDS}
              style={AUTOCOMPLETE_STYLE}
              ongmp-select={handleOriginSelect}
            />
          </div>
        </div>

        <div className="endpoint-card">
          <div className="endpoint-label-row">
            <span className="endpoint-dot endpoint-dot-dest" aria-hidden="true">
              <Flag size={12} />
            </span>
            <span className="endpoint-label">Destination</span>
            {destination ? (
              <span className="endpoint-chip" title={destination.address}>
                {destination.name}
              </span>
            ) : (
              <span className="endpoint-chip endpoint-chip-loading">
                {isResolvingEndpoints ? 'Resolving Chautauqua Park...' : 'Not set'}
              </span>
            )}
          </div>
          <div className="autocomplete-shell">
            <gmp-place-autocomplete
              id="destination-autocomplete-input"
              data-testid="destination-autocomplete-input"
              placeholder={
                destination
                  ? `${destination.name} (search to change)`
                  : 'Search destination in Denver / Boulder...'
              }
              locationBias={DENVER_BOULDER_BOUNDS}
              includedRegionCodes={INCLUDED_REGION_CODES}
              internalUsageAttributionIds={ATTRIBUTION_IDS}
              style={AUTOCOMPLETE_STYLE}
              ongmp-select={handleDestinationSelect}
            />
          </div>
        </div>
      </section>

      <section className="sidebar-section">
        <div className="section-header-row">
          <h2 className="section-title">Travel Modes</h2>
          <span className="section-hint">Live Routes API v2</span>
        </div>

        <div className="mode-grid" role="tablist" aria-label="Travel modes">
          {TRAVEL_MODES_ORDER.map((modeKey) => {
            const meta = MODE_META[modeKey];
            const Icon = MODE_ICON_MAP[modeKey];
            const result = modeResults[modeKey];
            const primary = result.routes[0];
            const isActive = activeMode === modeKey;

            return (
              <button
                key={modeKey}
                id={meta.btnId}
                data-testid={meta.btnId}
                type="button"
                role="tab"
                aria-selected={isActive}
                className={`mode-tile ${isActive ? 'mode-tile-active' : ''}`}
                onClick={() => onModeChange(modeKey)}
              >
                <div className="mode-tile-top">
                  <Icon size={16} />
                  <span className="mode-tile-name">{meta.label}</span>
                  {meta.isBetaPath && (
                    <span className="mode-beta-tag">Beta</span>
                  )}
                </div>
                <div className="mode-tile-eta">
                  {result.status === 'loading'
                    ? 'Calculating...'
                    : primary
                      ? primary.durationText
                      : result.status === 'error'
                        ? 'Unavailable'
                        : '—'}
                </div>
                <div className="mode-tile-dist">
                  {primary ? primary.distanceText : '\u00A0'}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="sidebar-section">
        <div className="section-header-row">
          <h2 className="section-title">Route Preferences</h2>
          <span className="section-hint">
            {activeMode === 'DRIVING' ? 'Active on map' : 'Applied to Driving'}
          </span>
        </div>

        <div className="modifiers-row">
          <button
            id="avoid-tolls-toggle"
            data-testid="avoid-tolls-toggle"
            type="button"
            role="switch"
            aria-checked={modifiers.avoidTolls}
            className={`modifier-pill ${modifiers.avoidTolls ? 'modifier-pill-active' : ''}`}
            onClick={() => onToggleModifier('avoidTolls')}
          >
            <Receipt size={14} />
            <span>Avoid Tolls</span>
          </button>

          <button
            id="avoid-highways-toggle"
            data-testid="avoid-highways-toggle"
            type="button"
            role="switch"
            aria-checked={modifiers.avoidHighways}
            className={`modifier-pill ${modifiers.avoidHighways ? 'modifier-pill-active' : ''}`}
            onClick={() => onToggleModifier('avoidHighways')}
          >
            <RouteOff size={14} />
            <span>Avoid Highways</span>
          </button>

          <button
            id="eco-friendly-toggle"
            data-testid="eco-friendly-toggle"
            type="button"
            role="switch"
            aria-checked={modifiers.ecoFriendly}
            className={`modifier-pill modifier-pill-eco ${modifiers.ecoFriendly ? 'modifier-pill-active' : ''}`}
            onClick={() => onToggleModifier('ecoFriendly')}
          >
            <Leaf size={14} />
            <span>Eco-Friendly</span>
          </button>
        </div>
      </section>

      <section className="sidebar-section sidebar-section-routes">
        <div className="section-header-row">
          <h2 className="section-title">
            {MODE_META[activeMode].label} Routes ({activeRoutes.length})
          </h2>
          {activeModeResult.status === 'loading' && (
            <span className="loading-dot-text">Updating...</span>
          )}
        </div>

        {activeModeResult.status === 'error' && (
          <div className="inline-alert inline-alert-warn" role="alert">
            <AlertTriangle size={15} />
            <span>
              {activeModeResult.error ??
                'Unable to compute routes for this travel mode.'}
            </span>
          </div>
        )}

        {activeModeResult.status === 'success' && activeRoutes.length === 0 && (
          <div className="inline-alert" role="status">
            <span>
              No {MODE_META[activeMode].label.toLowerCase()} routes were
              returned between these points.
            </span>
          </div>
        )}

        <div
          id="route-cards-list"
          data-testid="route-cards-list"
          className="route-cards-list"
        >
          {activeRoutes.map((option, idx) => {
            const isSelected = idx === selectedRouteIndex;
            return (
              <button
                key={option.id}
                id={`route-card-${idx}`}
                data-testid={`route-card-${idx}`}
                type="button"
                className={`route-card ${isSelected ? 'route-card-selected' : ''}`}
                onClick={() => onSelectRoute(idx)}
              >
                <div
                  className="route-card-swatch"
                  style={{ backgroundColor: option.color }}
                  aria-hidden="true"
                />
                <div className="route-card-body">
                  <div className="route-card-top">
                    <span className="route-card-label">{option.label}</span>
                    <span className="route-card-eta">{option.durationText}</span>
                  </div>
                  <div className="route-card-mid">
                    <span className="route-card-desc">{option.description}</span>
                    <span className="route-card-dist">{option.distanceText}</span>
                  </div>
                  {(option.isEcoFriendly ||
                    option.hasTolls ||
                    option.fuelLitersText ||
                    option.warnings.length > 0) && (
                    <div className="route-card-badges">
                      {option.isEcoFriendly && (
                        <span className="route-badge route-badge-eco">
                          <Leaf size={11} />
                          Eco Route
                        </span>
                      )}
                      {option.fuelLitersText && (
                        <span className="route-badge route-badge-neutral">
                          {option.fuelLitersText}
                        </span>
                      )}
                      {option.hasTolls && (
                        <span className="route-badge route-badge-toll">
                          {option.tollText ?? 'Tolls'}
                        </span>
                      )}
                      {option.warnings.length > 0 && (
                        <span
                          className="route-badge route-badge-warn"
                          title={option.warnings.join(' ')}
                        >
                          <AlertTriangle size={11} />
                          Path Notice
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </aside>
  );
}
