import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  APIProvider,
  Map as VisGlMap,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  Activity,
  Building2,
  Hexagon,
  Layers,
  MapPin,
  RotateCcw,
  ScatterChart,
} from 'lucide-react';
import { NYC_DISTRICTS } from './data/nycDistricts';
import { NYC_SENSOR_POINTS } from './data/sensorDataset';
import type {
  BasemapType,
  CivicHubPlace,
  DeckLayerMode,
  DistrictFeature,
  ElevationProfile,
  TerraDrawModeType,
} from './types/gis';
import {
  computePolygonAreaKm2,
  computePolygonCentroid,
  computeZoneAnalytics,
  getCapacityColorHex,
  getPolygonBoundsLiteral,
  pointInPolygon,
  samplePolygonPoints,
} from './utils/geometry';
import { PlaceAutocompleteJumper } from './components/PlaceAutocompleteJumper';
import { DistrictGeoJsonLayer } from './components/DistrictGeoJsonLayer';
import { DeckGlSensorOverlay } from './components/DeckGlSensorOverlay';
import { TerraDrawController } from './components/TerraDrawController';
import { CivicPlaceMarkers } from './components/CivicPlaceMarkers';
import { ElevationInspectorCard } from './components/ElevationInspectorCard';
import { ElevationSamplerEffect } from './components/ElevationSamplerEffect';

const NYC_CENTER = { lat: 40.73061, lng: -73.98661 };
const NYC_DEFAULT_ZOOM = 12;

const BASEMAP_OPTIONS: Array<{ id: BasemapType; label: string }> = [
  { id: 'roadmap', label: 'Roadmap' },
  { id: 'satellite', label: 'Satellite' },
  { id: 'hybrid', label: 'Hybrid' },
  { id: 'terrain', label: 'Terrain' },
];

const TOTAL_DISTRICTS_AREA_KM2 = Number(
  NYC_DISTRICTS.reduce(
    (acc, d) => acc + computePolygonAreaKm2(d.geometry.coordinates[0]),
    0
  ).toFixed(2)
);

const DEFAULT_ELEVATION_COORDS = NYC_DISTRICTS.map((d) => {
  const c = computePolygonCentroid(d.geometry.coordinates[0]);
  return { lat: c.lat, lng: c.lng, label: d.properties.name };
});

function MapBasemapSync({
  basemapType,
  selectedDistrict,
  resetSignal,
}: {
  basemapType: BasemapType;
  selectedDistrict: DistrictFeature | null;
  resetSignal: number;
}) {
  const map = useMap('nyc-gis-map');

  useEffect(() => {
    if (!map) return;
    map.setMapTypeId(basemapType);
  }, [map, basemapType]);

  useEffect(() => {
    if (!map || !selectedDistrict) return;
    const bounds = getPolygonBoundsLiteral(
      selectedDistrict.geometry.coordinates[0]
    );
    map.fitBounds(bounds, { top: 64, right: 48, bottom: 64, left: 48 });
  }, [map, selectedDistrict]);

  useEffect(() => {
    if (!map || resetSignal === 0) return;
    map.panTo(NYC_CENTER);
    map.setZoom(NYC_DEFAULT_ZOOM);
  }, [map, resetSignal]);

  return null;
}

export default function App() {
  const rawApiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  const hasApiKey =
    rawApiKey.length > 0 && rawApiKey !== 'your_google_maps_api_key_here';

  const [basemapType, setBasemapType] = useState<BasemapType>('roadmap');
  const [deckMode, setDeckMode] = useState<DeckLayerMode>('scatterplot');
  const [showGeoJson, setShowGeoJson] = useState<boolean>(true);
  const [terraMode, setTerraMode] = useState<TerraDrawModeType>('static');

  const [selectedDistrictId, setSelectedDistrictId] = useState<string | null>(
    null
  );
  const [customPolygonRing, setCustomPolygonRing] = useState<
    [number, number][] | null
  >(null);
  const [resetSignal, setResetSignal] = useState<number>(0);

  const [webglActive, setWebglActive] = useState<boolean>(true);
  const [manualSampleNonce, setManualSampleNonce] = useState<number>(0);

  const [elevationProfile, setElevationProfile] = useState<ElevationProfile>({
    status: 'idle',
    scopeLabel: 'NYC Grid Districts (Citywide)',
    minMeters: null,
    meanMeters: null,
    maxMeters: null,
    resolutionMeters: null,
    samples: [],
  });

  const [civicPlaces, setCivicPlaces] = useState<CivicHubPlace[]>([]);
  const [placesStatus, setPlacesStatus] = useState<{
    loading: boolean;
    error?: string;
  }>({ loading: false });
  const [selectedPlace, setSelectedPlace] = useState<CivicHubPlace | null>(
    null
  );
  const [jumpedPlace, setJumpedPlace] = useState<CivicHubPlace | null>(null);

  const selectedDistrict = useMemo(
    () =>
      NYC_DISTRICTS.find((d) => d.properties.id === selectedDistrictId) ?? null,
    [selectedDistrictId]
  );

  // Filter sensor dataset according to custom Terra Draw polygon or selected district
  const filteredSensors = useMemo(() => {
    if (customPolygonRing && customPolygonRing.length >= 4) {
      const polyCoords: [number, number][][] = [customPolygonRing];
      return NYC_SENSOR_POINTS.filter((s) =>
        pointInPolygon(s.lng, s.lat, polyCoords)
      );
    }
    if (selectedDistrict) {
      return NYC_SENSOR_POINTS.filter(
        (s) => s.districtId === selectedDistrict.properties.id
      );
    }
    return NYC_SENSOR_POINTS;
  }, [customPolygonRing, selectedDistrict]);

  const activeSensorIds = useMemo<Record<string, true> | null>(() => {
    if (!customPolygonRing && !selectedDistrict) return null;
    const lookup: Record<string, true> = {};
    for (const s of filteredSensors) {
      lookup[s.id] = true;
    }
    return lookup;
  }, [customPolygonRing, selectedDistrict, filteredSensors]);

  const zoneAnalytics = useMemo(() => {
    if (customPolygonRing && customPolygonRing.length >= 4) {
      const areaKm2 = computePolygonAreaKm2(customPolygonRing);
      return computeZoneAnalytics(
        filteredSensors,
        'custom',
        'Custom Terra Draw Zone',
        areaKm2
      );
    }
    if (selectedDistrict) {
      const areaKm2 = computePolygonAreaKm2(
        selectedDistrict.geometry.coordinates[0]
      );
      return computeZoneAnalytics(
        filteredSensors,
        'district',
        selectedDistrict.properties.name,
        areaKm2
      );
    }
    return computeZoneAnalytics(
      NYC_SENSOR_POINTS,
      'citywide',
      'NYC Citywide Network',
      TOTAL_DISTRICTS_AREA_KM2
    );
  }, [customPolygonRing, selectedDistrict, filteredSensors]);

  // Compute Elevation API sample coordinates and deterministic request key
  const elevationRequest = useMemo(() => {
    if (customPolygonRing && customPolygonRing.length >= 4) {
      const coords = samplePolygonPoints(customPolygonRing, 10);
      const ringSignature = customPolygonRing
        .slice(0, 4)
        .map((c) => `${c[0].toFixed(4)},${c[1].toFixed(4)}`)
        .join('|');
      return {
        key: `custom:${customPolygonRing.length}:${ringSignature}:${manualSampleNonce}`,
        scopeLabel: 'Custom Terra Draw Zone',
        coords,
      };
    }
    if (selectedDistrict) {
      const coords = samplePolygonPoints(
        selectedDistrict.geometry.coordinates[0],
        8
      );
      return {
        key: `district:${selectedDistrict.properties.id}:${manualSampleNonce}`,
        scopeLabel: selectedDistrict.properties.name,
        coords,
      };
    }
    return {
      key: `citywide:${manualSampleNonce}`,
      scopeLabel: 'NYC Grid Districts (Citywide)',
      coords: DEFAULT_ELEVATION_COORDS,
    };
  }, [customPolygonRing, selectedDistrict, manualSampleNonce]);

  const handleSelectDistrict = useCallback((districtId: string) => {
    setSelectedDistrictId(districtId);
    setCustomPolygonRing(null);
  }, []);

  const handlePolygonChange = useCallback(
    (ring: [number, number][] | null) => {
      setCustomPolygonRing(ring);
      if (ring) {
        setSelectedDistrictId(null);
      }
    },
    []
  );

  const handleResetCitywide = useCallback(() => {
    setSelectedDistrictId(null);
    setCustomPolygonRing(null);
    setResetSignal((n) => n + 1);
  }, []);

  const handlePlaceJump = useCallback((place: CivicHubPlace) => {
    setJumpedPlace(place);
    setSelectedPlace(place);
  }, []);

  const handleSampleElevation = useCallback(() => {
    setManualSampleNonce((n) => n + 1);
  }, []);

  const workbenchContent = (
    <div className="workbench-shell">
      <header className="workbench-header" data-testid="workbench-header">
        <div className="brand-block">
          <div className="brand-badge">GIS</div>
          <div className="brand-text">
            <h1>MetroGrid NYC</h1>
            <span>Spatial Intelligence Workbench</span>
          </div>
        </div>

        <div className="header-search">
          {hasApiKey ? (
            <PlaceAutocompleteJumper onPlaceJump={handlePlaceJump} />
          ) : (
            <div className="autocomplete-placeholder">
              Configure VITE_GOOGLE_MAPS_API_KEY to enable Place Autocomplete
            </div>
          )}
        </div>

        <div className="header-controls">
          <div
            className="segmented-group"
            data-testid="basemap-switcher"
            role="group"
            aria-label="Basemap switcher"
          >
            {BASEMAP_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-testid={`basemap-btn-${opt.id}`}
                className={`seg-btn ${basemapType === opt.id ? 'seg-btn-active' : ''}`}
                onClick={() => setBasemapType(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div
            className="segmented-group"
            data-testid="deckgl-layer-controls"
            role="group"
            aria-label="Spatial layer controls"
          >
            <button
              type="button"
              data-testid="deckgl-mode-scatterplot"
              className={`seg-btn seg-btn-icon ${deckMode === 'scatterplot' ? 'seg-btn-active' : ''}`}
              onClick={() => setDeckMode('scatterplot')}
              title="deck.gl ScatterplotLayer"
            >
              <ScatterChart size={14} />
              <span>Points</span>
            </button>
            <button
              type="button"
              data-testid="deckgl-mode-hexagon"
              className={`seg-btn seg-btn-icon ${deckMode === 'hexagon' ? 'seg-btn-active' : ''}`}
              onClick={() => setDeckMode('hexagon')}
              title="deck.gl HexagonLayer aggregation"
            >
              <Hexagon size={14} />
              <span>Hexbin</span>
            </button>
            <button
              type="button"
              data-testid="toggle-geojson-btn"
              className={`seg-btn seg-btn-icon ${showGeoJson ? 'seg-btn-active' : ''}`}
              onClick={() => setShowGeoJson((v) => !v)}
              title="Toggle GeoJSON district boundaries"
            >
              <Layers size={14} />
              <span>Districts</span>
            </button>
          </div>
        </div>
      </header>

      <main className="workbench-workspace">
        <aside className="analytics-sidebar" aria-label="Spatial analytics">
          {/* 1. Zone Analytics KPI Panel */}
          <section
            className="panel-card"
            data-testid="zone-analytics-panel"
            aria-label="Zone Analytics Summary"
          >
            <div className="panel-card-header">
              <div className="panel-card-title">
                <Activity size={16} className="title-icon" />
                <span>Zone Analytics</span>
              </div>
              {zoneAnalytics.scopeType !== 'citywide' && (
                <button
                  type="button"
                  className="btn-inline"
                  onClick={handleResetCitywide}
                >
                  <RotateCcw size={12} />
                  <span>Citywide</span>
                </button>
              )}
            </div>

            <div className="scope-banner">
              <span className={`scope-pill scope-${zoneAnalytics.scopeType}`}>
                {zoneAnalytics.scopeType === 'custom'
                  ? 'Terra Draw Zone'
                  : zoneAnalytics.scopeType === 'district'
                    ? 'Selected District'
                    : 'Citywide'}
              </span>
              <span className="scope-name">{zoneAnalytics.scopeLabel}</span>
            </div>

            <div className="kpi-grid-4">
              <div className="kpi-cell">
                <span className="kpi-label">Sensors</span>
                <span className="kpi-value">
                  {zoneAnalytics.sensorCount.toLocaleString()}
                </span>
              </div>
              <div className="kpi-cell">
                <span className="kpi-label">Avg Load</span>
                <span className="kpi-value">{zoneAnalytics.avgLoadPct}%</span>
              </div>
              <div className="kpi-cell">
                <span className="kpi-label">Peak Load</span>
                <span className="kpi-value">{zoneAnalytics.peakLoadPct}%</span>
              </div>
              <div className="kpi-cell">
                <span className="kpi-label">Zone Area</span>
                <span className="kpi-value">{zoneAnalytics.areaKm2} km²</span>
              </div>
            </div>

            <div className="panel-meta-row">
              <span>Aggregated Demand: {zoneAnalytics.totalMw} MW</span>
              <span>
                Renderer: {webglActive ? 'deck.gl WebGL2' : '2D Canvas Overlay'}
              </span>
            </div>
          </section>

          {/* 2. Terrain Elevation Inspector */}
          <ElevationInspectorCard
            profile={elevationProfile}
            onSampleElevation={handleSampleElevation}
          />

          {/* 3. NYC District Capacity Directory */}
          <section
            className="panel-card"
            data-testid="district-selector-list"
            aria-label="NYC District Capacity Directory"
          >
            <div className="panel-card-header">
              <div className="panel-card-title">
                <Building2 size={16} className="title-icon" />
                <span>NYC District Capacity ({NYC_DISTRICTS.length})</span>
              </div>
            </div>

            <div className="district-list">
              {NYC_DISTRICTS.map((district) => {
                const props = district.properties;
                const isSelected = selectedDistrictId === props.id;
                const color = getCapacityColorHex(props.capacityPct);
                return (
                  <button
                    key={props.id}
                    type="button"
                    data-testid={`district-item-${props.id}`}
                    className={`district-item ${isSelected ? 'district-item-selected' : ''}`}
                    onClick={() => handleSelectDistrict(props.id)}
                  >
                    <div className="district-item-top">
                      <span className="district-name">{props.name}</span>
                      <span
                        className="capacity-badge"
                        style={{
                          backgroundColor: `${color}22`,
                          color,
                          borderColor: `${color}55`,
                        }}
                      >
                        {props.capacityPct}%
                      </span>
                    </div>
                    <div className="district-item-meta">
                      <span>{props.borough}</span>
                      <span>
                        {props.substationCount} substations · {props.targetMw} MW
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4. Live NYC Civic Reference Hubs */}
          <section
            className="panel-card"
            data-testid="live-places-panel"
            aria-label="Live NYC Civic Reference Hubs"
          >
            <div className="panel-card-header">
              <div className="panel-card-title">
                <MapPin size={16} className="title-icon" />
                <span>Live NYC Civic Hubs</span>
              </div>
              <span className="panel-count">{civicPlaces.length}</span>
            </div>

            {placesStatus.loading && (
              <div className="inline-notice">
                Querying Places API (New) for NYC civic transit hubs…
              </div>
            )}

            {placesStatus.error && (
              <div className="inline-notice inline-notice-warn">
                {placesStatus.error}
              </div>
            )}

            {!hasApiKey && (
              <div className="inline-notice inline-notice-warn">
                Set <code>VITE_GOOGLE_MAPS_API_KEY</code> in{' '}
                <code>.env.local</code> to load live Places API (New) hubs.
              </div>
            )}

            {civicPlaces.length > 0 && (
              <div className="places-list">
                {civicPlaces.map((place) => (
                  <button
                    key={place.id}
                    type="button"
                    className={`place-item ${selectedPlace?.id === place.id ? 'place-item-selected' : ''}`}
                    onClick={() => {
                      setSelectedPlace(place);
                    }}
                  >
                    <div className="place-name">{place.displayName}</div>
                    <div className="place-address">{place.formattedAddress}</div>
                  </button>
                ))}
              </div>
            )}
          </section>
        </aside>

        {/* Main Right Map Pane */}
        <section className="map-pane" aria-label="Interactive GIS Map">
          <div className="map-canvas" data-testid="map-canvas">
            {hasApiKey ? (
              <VisGlMap
                id="nyc-gis-map"
                defaultCenter={NYC_CENTER}
                defaultZoom={NYC_DEFAULT_ZOOM}
                mapId="DEMO_MAP_ID"
                mapTypeId={basemapType}
                internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}
                gestureHandling="greedy"
                mapTypeControl={false}
                streetViewControl={false}
                fullscreenControl={false}
                style={{ width: '100%', height: '100%' }}
              >
                <MapBasemapSync
                  basemapType={basemapType}
                  selectedDistrict={selectedDistrict}
                  resetSignal={resetSignal}
                />
                <DistrictGeoJsonLayer
                  visible={showGeoJson}
                  selectedDistrictId={selectedDistrictId}
                  isDrawingActive={terraMode !== 'static'}
                  onSelectDistrict={handleSelectDistrict}
                />
                <DeckGlSensorOverlay
                  sensors={NYC_SENSOR_POINTS}
                  activeSensorIds={activeSensorIds}
                  mode={deckMode}
                  onWebGlStatusChange={setWebglActive}
                />
                <TerraDrawController
                  mode={terraMode}
                  hasActiveZone={Boolean(customPolygonRing)}
                  onModeChange={setTerraMode}
                  onPolygonChange={handlePolygonChange}
                />
                <CivicPlaceMarkers
                  places={civicPlaces}
                  selectedPlace={selectedPlace}
                  jumpedPlace={jumpedPlace}
                  onPlacesLoaded={setCivicPlaces}
                  onSelectPlace={setSelectedPlace}
                  onStatusChange={setPlacesStatus}
                />
                <ElevationSamplerEffect
                  requestKey={elevationRequest.key}
                  scopeLabel={elevationRequest.scopeLabel}
                  sampleCoords={elevationRequest.coords}
                  onProfileUpdate={setElevationProfile}
                />
              </VisGlMap>
            ) : (
              <div className="missing-key-overlay">
                <div className="missing-key-card">
                  <h2>Google Maps API Key Required</h2>
                  <p>
                    Add <code>VITE_GOOGLE_MAPS_API_KEY</code> to{' '}
                    <code>.env.local</code> to initialize the interactive NYC
                    map, GeoJSON districts, deck.gl sensor layers, Terra Draw
                    polygon tool, Elevation API, and Places API (New).
                  </p>
                  <p className="missing-key-hint">
                    See <code>.env.example</code> or <code>README.md</code> for
                    free zero-billing Maps Demo Key instructions.
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="map-legend" aria-label="Capacity Legend">
            <div className="legend-title">Grid Capacity Load</div>
            <div className="legend-items">
              <span className="legend-item">
                <i className="swatch swatch-optimal" /> &lt;60% Optimal
              </span>
              <span className="legend-item">
                <i className="swatch swatch-elevated" /> 60–74% Elevated
              </span>
              <span className="legend-item">
                <i className="swatch swatch-high" /> 75–87% High
              </span>
              <span className="legend-item">
                <i className="swatch swatch-critical" /> ≥88% Critical
              </span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );

  if (!hasApiKey) {
    return workbenchContent;
  }

  return (
    <APIProvider
      apiKey={rawApiKey}
      version="weekly"
      language="en"
      region="US"
      libraries={['places', 'elevation', 'marker']}
    >
      {workbenchContent}
    </APIProvider>
  );
}
