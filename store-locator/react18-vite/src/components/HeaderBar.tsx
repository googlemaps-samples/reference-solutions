import React, { useEffect, useRef } from 'react';
import {
  Car,
  Footprints,
  Loader2,
  MapPin,
  Navigation,
  Search,
  TrainFront,
  Zap
} from 'lucide-react';
import type {
  AutocompletePredictionItem,
  OriginPoint,
  TravelModeKey
} from '../types/locator';
import { NYC_ORIGIN_PRESETS } from '../utils/branchClassifier';

interface HeaderBarProps {
  origin: OriginPoint;
  onSelectPresetOrigin: (preset: OriginPoint) => void;
  travelMode: TravelModeKey;
  onChangeTravelMode: (mode: TravelModeKey) => void;
  onRouteToFastest: () => void;
  hasFastestBranch: boolean;
  query: string;
  onQueryChange: (val: string) => void;
  predictions: AutocompletePredictionItem[];
  isSearching: boolean;
  isDropdownOpen: boolean;
  setIsDropdownOpen: (open: boolean) => void;
  autocompleteError: string | null;
  onSelectPrediction: (item: AutocompletePredictionItem) => Promise<void>;
  onSubmitSearch: (raw: string) => Promise<void>;
}

function getTravelIcon(mode: TravelModeKey) {
  switch (mode) {
    case 'WALK':
      return <Footprints size={15} aria-hidden="true" />;
    case 'TRANSIT':
      return <TrainFront size={15} aria-hidden="true" />;
    case 'DRIVE':
    default:
      return <Car size={15} aria-hidden="true" />;
  }
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  origin,
  onSelectPresetOrigin,
  travelMode,
  onChangeTravelMode,
  onRouteToFastest,
  hasFastestBranch,
  query,
  onQueryChange,
  predictions,
  isSearching,
  isDropdownOpen,
  setIsDropdownOpen,
  autocompleteError,
  onSelectPrediction,
  onSubmitSearch
}) => {
  const searchWrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        searchWrapperRef.current &&
        !searchWrapperRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [setIsDropdownOpen]);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void onSubmitSearch(query);
  };

  return (
    <header className="app-header" data-testid="app-header">
      <div className="brand-block">
        <div className="brand-mark" aria-hidden="true">
          <Navigation size={18} />
        </div>
        <div className="brand-copy">
          <span className="brand-title">MetroGrid NYC</span>
          <span className="brand-subtitle">Stores, Kiosks &amp; 24/7 ATMs</span>
        </div>
      </div>

      <div className="header-search-group" ref={searchWrapperRef}>
        <form className="origin-search-form" onSubmit={handleFormSubmit}>
          <Search className="search-icon" size={16} aria-hidden="true" />
          <input
            type="text"
            className="origin-search-input"
            data-testid="origin-search-input"
            placeholder="Search NYC starting address or landmark..."
            aria-label="Search starting location in New York City"
            value={query}
            onFocus={() => {
              if (predictions.length > 0) {
                setIsDropdownOpen(true);
              }
            }}
            onChange={(e) => onQueryChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setIsDropdownOpen(false);
              }
            }}
          />
          {isSearching && (
            <Loader2
              className="search-spinner"
              size={15}
              aria-label="Searching"
            />
          )}
          <button type="submit" className="search-submit-btn">
            Set Origin
          </button>
        </form>

        {isDropdownOpen && predictions.length > 0 && (
          <ul
            className="autocomplete-dropdown"
            data-testid="autocomplete-dropdown"
            role="listbox"
            aria-label="NYC location suggestions"
          >
            {predictions.map((item) => (
              <li key={item.placeId}>
                <button
                  type="button"
                  className="autocomplete-option"
                  onClick={() => {
                    void onSelectPrediction(item);
                  }}
                >
                  <MapPin
                    size={14}
                    className="autocomplete-pin"
                    aria-hidden="true"
                  />
                  <span className="autocomplete-text">
                    <span className="autocomplete-main">{item.mainText}</span>
                    {item.secondaryText && (
                      <span className="autocomplete-sub">
                        {item.secondaryText}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {autocompleteError && (
          <div className="search-error-tip" role="status">
            {autocompleteError}
          </div>
        )}
      </div>

      <div className="header-presets" aria-label="Quick NYC origin presets">
        {NYC_ORIGIN_PRESETS.slice(0, 3).map((preset) => {
          const isCurrent = origin.name === preset.name;
          return (
            <button
              key={preset.name}
              type="button"
              className={`preset-pill ${isCurrent ? 'is-active' : ''}`}
              onClick={() => onSelectPresetOrigin(preset)}
              title={`Set origin to ${preset.name}`}
            >
              {preset.name.replace('Midtown / ', '').replace(' Terminal', '')}
            </button>
          );
        })}
      </div>

      <div className="header-actions">
        <label className="travel-mode-wrapper">
          <span className="travel-mode-icon">{getTravelIcon(travelMode)}</span>
          <select
            className="travel-mode-select"
            data-testid="travel-mode-select"
            aria-label="Travel mode"
            value={travelMode}
            onChange={(e) =>
              onChangeTravelMode(e.target.value as TravelModeKey)
            }
          >
            <option value="DRIVE">Drive</option>
            <option value="WALK">Walk</option>
            <option value="TRANSIT">Transit</option>
          </select>
        </label>

        <button
          type="button"
          className="route-fastest-btn"
          data-testid="route-fastest-button"
          onClick={onRouteToFastest}
          disabled={!hasFastestBranch}
        >
          <Zap size={15} aria-hidden="true" />
          <span>Route to Fastest</span>
        </button>
      </div>
    </header>
  );
};
