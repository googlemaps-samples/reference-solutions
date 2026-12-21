import { Globe2, Hexagon, Layers, Map as MapIcon, Satellite, ScatterChart } from 'lucide-react';
import type { BasemapType, CivicPlaceHub, DeckLayerMode } from '../types/spatial';
import { PlaceSearchControl } from './PlaceSearchControl';

interface WorkbenchHeaderProps {
  mapsReady: boolean;
  basemap: BasemapType;
  onBasemapChange: (basemap: BasemapType) => void;
  deckMode: DeckLayerMode;
  onDeckModeChange: (mode: DeckLayerMode) => void;
  showGeoJson: boolean;
  onToggleGeoJson: () => void;
  onPlaceJump: (
    place: CivicPlaceHub,
    viewport?: google.maps.LatLngBounds | null,
  ) => void;
}

const BASEMAP_OPTIONS: { id: BasemapType; label: string }[] = [
  { id: 'roadmap', label: 'Roadmap' },
  { id: 'satellite', label: 'Satellite' },
  { id: 'hybrid', label: 'Hybrid' },
  { id: 'terrain', label: 'Terrain' },
];

export function WorkbenchHeader({
  mapsReady,
  basemap,
  onBasemapChange,
  deckMode,
  onDeckModeChange,
  showGeoJson,
  onToggleGeoJson,
  onPlaceJump,
}: WorkbenchHeaderProps) {
  return (
    <header className="workbench-header" data-testid="workbench-header">
      <div className="brand-block">
        <div className="brand-badge" aria-hidden="true">
          <Globe2 size={18} />
        </div>
        <div className="brand-copy">
          <span className="brand-title">NYC Spatial Intelligence</span>
          <span className="brand-subtitle">Enterprise GIS Workbench</span>
        </div>
      </div>

      <div className="header-search-slot">
        {mapsReady ? (
          <PlaceSearchControl onSelectPlace={onPlaceJump} />
        ) : (
          <div className="header-autocomplete-placeholder">
            <input
              type="text"
              disabled
              placeholder="Set VITE_GOOGLE_MAPS_API_KEY for live Place Search..."
              aria-label="Place search disabled until API key is set"
            />
          </div>
        )}
      </div>

      <div className="header-controls-group">
        <div
          className="segmented-group"
          role="group"
          aria-label="Basemap layer switcher"
          data-testid="basemap-switcher"
        >
          {BASEMAP_OPTIONS.map((opt) => {
            const active = basemap === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`basemap-btn-${opt.id}`}
                aria-pressed={active}
                className={`seg-btn ${active ? 'is-active' : ''}`}
                onClick={() => onBasemapChange(opt.id)}
              >
                {opt.id === 'satellite' || opt.id === 'hybrid' ? (
                  <Satellite size={13} />
                ) : (
                  <MapIcon size={13} />
                )}
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>

        <div
          className="segmented-group"
          role="group"
          aria-label="deck.gl and GeoJSON layer controls"
          data-testid="deckgl-layer-controls"
        >
          <button
            type="button"
            data-testid="deckgl-mode-scatterplot"
            aria-pressed={deckMode === 'scatterplot'}
            className={`seg-btn ${deckMode === 'scatterplot' ? 'is-active' : ''}`}
            onClick={() => onDeckModeChange('scatterplot')}
          >
            <ScatterChart size={13} />
            <span>Scatterplot</span>
          </button>

          <button
            type="button"
            data-testid="deckgl-mode-hexagon"
            aria-pressed={deckMode === 'hexagon'}
            className={`seg-btn ${deckMode === 'hexagon' ? 'is-active' : ''}`}
            onClick={() => onDeckModeChange('hexagon')}
          >
            <Hexagon size={13} />
            <span>Hexagon</span>
          </button>

          <button
            type="button"
            data-testid="toggle-geojson-btn"
            aria-pressed={showGeoJson}
            className={`seg-btn ${showGeoJson ? 'is-active-emerald' : ''}`}
            onClick={onToggleGeoJson}
          >
            <Layers size={13} />
            <span>GeoJSON Zones</span>
          </button>
        </div>
      </div>
    </header>
  );
}
