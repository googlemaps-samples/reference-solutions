'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MapsLibraryLoader, type LibraryName } from '@googlemaps/react';
import { GoogleMapsOverlay } from '@deck.gl/google-maps';
import { ScatterplotLayer } from '@deck.gl/layers';
import { HexagonLayer } from '@deck.gl/aggregation-layers';
import { TerraDraw, TerraDrawPolygonMode, TerraDrawSelectMode } from 'terra-draw';
import { TerraDrawGoogleMapsAdapter } from 'terra-draw-google-maps-adapter';
import {
  NYC_CENTER,
  NYC_DISTRICTS_GEOJSON,
  NYC_INITIAL_ZOOM,
  NYC_SENSORS,
  SEED_SEARCH_QUERY,
  getCapacityFillColor,
  getCapacityStrokeColor,
} from '@/lib/nycData';
import {
  computePolygonAreaKm2,
  computeZoneMetrics,
  filterSensorsInPolygons,
  getDistrictBoundsLiteral,
  isWebGL2Supported,
  samplePolygonElevationLocations,
} from '@/lib/spatialMath';
import type {
  BasemapType,
  CivicPlace,
  DeckGlMode,
  DistrictFeature,
  DrawMode,
  ElevationSample,
  ElevationSummary,
  SensorPoint,
} from '@/lib/types';
import { MapsErrorBoundary } from './MapsErrorBoundary';
import {
  createCanvasSensorFallbackOverlay,
  type SensorFallbackOverlayController,
} from './CanvasFallbackOverlay';

const LIBRARIES: LibraryName[] = ['core', 'maps', 'marker', 'places', 'elevation'];
const ATTRIBUTION_IDS = ['gmp_git_agentsamples_v1.0.0'];
const INITIAL_CENTER: google.maps.LatLngLiteral = {
  lat: NYC_CENTER.lat,
  lng: NYC_CENTER.lng,
};
const INITIAL_ZOOM = NYC_INITIAL_ZOOM;
const NYC_LOCATION_BIAS: google.maps.places.LocationBias = {
  center: INITIAL_CENTER,
  radius: 18000,
};

const HEX_COLOR_RANGE: [number, number, number][] = [
  [14, 165, 233],
  [20, 184, 166],
  [245, 158, 11],
  [249, 115, 22],
  [239, 68, 68],
  [185, 28, 28],
];

const DEFAULT_ELEVATION_POINTS: Array<{ lat: number; lng: number }> = [
  { lat: 40.7061, lng: -74.0088 }, // Lower Manhattan
  { lat: 40.7484, lng: -73.9857 }, // Midtown
  { lat: 40.7982, lng: -73.9524 }, // Upper Manhattan
  { lat: 40.6943, lng: -73.9866 }, // Downtown Brooklyn
  { lat: 40.7447, lng: -73.9485 }, // Long Island City
  { lat: 40.8165, lng: -73.9168 }, // South Bronx
];

function getScatterColor(load: number, dimmed: boolean): [number, number, number, number] {
  const alpha = dimmed ? 40 : 215;
  if (load >= 85) return [220, 38, 38, alpha];
  if (load >= 70) return [234, 88, 12, alpha];
  if (load >= 55) return [217, 119, 6, alpha];
  return [14, 165, 233, alpha];
}

interface CivicMarkerProps {
  place: CivicPlace;
  isSelected: boolean;
  onSelect: (place: CivicPlace) => void;
}

function CivicMarker({ place, isSelected, onSelect }: CivicMarkerProps) {
  const handleClick = useCallback(() => {
    onSelect(place);
  }, [onSelect, place]);

  return (
    <gmp-advanced-marker
      position={place.location}
      title={place.displayName}
      gmpClickable
      ongmp-click={handleClick}
    >
      <div className={`civic-pin ${isSelected ? 'active' : ''}`}>
        {place.displayName.length > 22
          ? `${place.displayName.slice(0, 20)}...`
          : place.displayName}
      </div>
    </gmp-advanced-marker>
  );
}

interface SpatialWorkbenchProps {
  hasApiKey: boolean;
}

function WorkbenchInner() {
  const mapElementRef = useRef<google.maps.MapElement>(null);
  const deckOverlayRef = useRef<GoogleMapsOverlay | null>(null);
  const canvasOverlayRef = useRef<SensorFallbackOverlayController | null>(null);
  const terraDrawRef = useRef<TerraDraw | null>(null);
  const placesInFlightRef = useRef(false);
  const elevationInFlightRef = useRef(false);

  const [basemap, setBasemap] = useState<BasemapType>('roadmap');
  const [deckMode, setDeckMode] = useState<DeckGlMode>('scatterplot');
  const [showGeoJson, setShowGeoJson] = useState<boolean>(true);
  const [drawMode, setDrawMode] = useState<DrawMode>('static');
  const [selectedDistrictId, setSelectedDistrictId] = useState<string | null>(null);
  const [customPolygons, setCustomPolygons] = useState<number[][][][]>([]);
  const [overlayEngine, setOverlayEngine] = useState<'deckgl' | 'canvas-fallback'>('deckgl');
  const [mapReady, setMapReady] = useState(false);

  const [civicPlaces, setCivicPlaces] = useState<CivicPlace[]>([]);
  const [placesStatus, setPlacesStatus] = useState<'loading' | 'ok' | 'unavailable'>('loading');
  const [placesNote, setPlacesNote] = useState<string>('');
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [searchedPin, setSearchedPin] = useState<CivicPlace | null>(null);

  const [elevationSummary, setElevationSummary] = useState<ElevationSummary>({
    status: 'idle',
    minMeters: null,
    meanMeters: null,
    maxMeters: null,
    resolutionMeters: null,
    samples: [],
    sourceLabel: 'NYC Baseline Grid',
  });

  const drawModeRef = useRef<DrawMode>(drawMode);
  drawModeRef.current = drawMode;

  const selectedDistrictIdRef = useRef<string | null>(selectedDistrictId);
  selectedDistrictIdRef.current = selectedDistrictId;

  const selectedDistrict: DistrictFeature | null = useMemo(
    () =>
      NYC_DISTRICTS_GEOJSON.features.find((f) => f.properties.id === selectedDistrictId) ?? null,
    [selectedDistrictId],
  );

  // Compute total citywide GeoJSON district area once
  const citywideAreaKm2 = useMemo(
    () =>
      NYC_DISTRICTS_GEOJSON.features.reduce(
        (acc, f) => acc + computePolygonAreaKm2(f.geometry.coordinates[0]),
        0,
      ),
    [],
  );

  // Determine active filtered sensors & zone analytics metrics
  const { activeSensors, highlightedSensorIds, zoneMetrics } = useMemo(() => {
    if (customPolygons.length > 0) {
      const filtered = filterSensorsInPolygons(NYC_SENSORS, customPolygons);
      const areaKm2 = customPolygons.reduce(
        (acc, poly) => acc + computePolygonAreaKm2(poly[0] ?? []),
        0,
      );
      const ids = new Set(filtered.map((s) => s.id));
      return {
        activeSensors: filtered,
        highlightedSensorIds: ids,
        zoneMetrics: computeZoneMetrics(
          filtered,
          'custom',
          'Custom Terra Draw Zone',
          areaKm2,
        ),
      };
    }

    if (selectedDistrict) {
      const filtered = NYC_SENSORS.filter(
        (s) => s.districtId === selectedDistrict.properties.id,
      );
      const areaKm2 = computePolygonAreaKm2(selectedDistrict.geometry.coordinates[0]);
      const ids = new Set(filtered.map((s) => s.id));
      return {
        activeSensors: filtered,
        highlightedSensorIds: ids,
        zoneMetrics: computeZoneMetrics(
          filtered,
          'district',
          selectedDistrict.properties.name,
          areaKm2,
        ),
      };
    }

    return {
      activeSensors: NYC_SENSORS,
      highlightedSensorIds: null,
      zoneMetrics: computeZoneMetrics(
        NYC_SENSORS,
        'citywide',
        'Citywide (All NYC)',
        citywideAreaKm2,
      ),
    };
  }, [citywideAreaKm2, customPolygons, selectedDistrict]);

  // Fetch elevation profile from /api/elevation BFF
  const fetchElevationProfile = useCallback(
    async (locations: Array<{ lat: number; lng: number }>, sourceLabel: string) => {
      if (locations.length === 0 || elevationInFlightRef.current) return;
      elevationInFlightRef.current = true;
      setElevationSummary((prev) => ({
        ...prev,
        status: 'loading',
        sourceLabel,
        message: undefined,
      }));

      try {
        const res = await fetch('/api/elevation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ locations }),
        });

        const payload = (await res.json()) as {
          status?: string;
          results?: ElevationSample[];
          error?: string;
        };

        if (!res.ok || payload.status !== 'OK' || !Array.isArray(payload.results) || payload.results.length === 0) {
          setElevationSummary({
            status: 'unavailable',
            minMeters: null,
            meanMeters: null,
            maxMeters: null,
            resolutionMeters: null,
            samples: [],
            sourceLabel,
            message:
              payload.error ??
              'Elevation API unavailable for current API key configuration.',
          });
          return;
        }

        const samples = payload.results;
        let minVal = Infinity;
        let maxVal = -Infinity;
        let sumVal = 0;
        let sumRes = 0;
        for (const s of samples) {
          if (s.elevation < minVal) minVal = s.elevation;
          if (s.elevation > maxVal) maxVal = s.elevation;
          sumVal += s.elevation;
          sumRes += s.resolution;
        }

        setElevationSummary({
          status: 'ok',
          minMeters: Number(minVal.toFixed(1)),
          meanMeters: Number((sumVal / samples.length).toFixed(1)),
          maxMeters: Number(maxVal.toFixed(1)),
          resolutionMeters: Number((sumRes / samples.length).toFixed(1)),
          samples,
          sourceLabel,
        });
      } catch {
        setElevationSummary({
          status: 'error',
          minMeters: null,
          meanMeters: null,
          maxMeters: null,
          resolutionMeters: null,
          samples: [],
          sourceLabel,
          message: 'Network error contacting /api/elevation proxy.',
        });
      } finally {
        elevationInFlightRef.current = false;
      }
    },
    [],
  );

  // Trigger elevation sampling for the current active scope
  const handleManualSampleElevation = useCallback(() => {
    if (customPolygons.length > 0) {
      const latestRing = customPolygons[customPolygons.length - 1][0] ?? [];
      const pts = samplePolygonElevationLocations(latestRing);
      void fetchElevationProfile(pts, 'Custom Study Zone');
      return;
    }
    if (selectedDistrict) {
      const pts = samplePolygonElevationLocations(selectedDistrict.geometry.coordinates[0]);
      void fetchElevationProfile(pts, selectedDistrict.properties.name);
      return;
    }
    void fetchElevationProfile(DEFAULT_ELEVATION_POINTS, 'NYC Baseline Grid');
  }, [customPolygons, fetchElevationProfile, selectedDistrict]);

  // Seed live Places API (New) civic reference hubs via BFF proxy
  useEffect(() => {
    if (placesInFlightRef.current) return;
    placesInFlightRef.current = true;
    let active = true;

    async function loadCivicHubs() {
      try {
        const res = await fetch('/api/places/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: SEED_SEARCH_QUERY, pageSize: 6 }),
        });
        const data = (await res.json()) as {
          status?: string;
          places?: CivicPlace[];
          error?: string;
        };
        if (!active) return;

        if (res.ok && data.status === 'OK' && Array.isArray(data.places)) {
          setCivicPlaces(data.places);
          setPlacesStatus('ok');
          setPlacesNote('');
        } else {
          setPlacesStatus('unavailable');
          setPlacesNote(data.error ?? 'Places API (New) unavailable for current key.');
        }
      } catch {
        if (!active) return;
        setPlacesStatus('unavailable');
        setPlacesNote('Unable to reach /api/places/search endpoint.');
      }
    }

    void loadCivicHubs();
    void fetchElevationProfile(DEFAULT_ELEVATION_POINTS, 'NYC Baseline Grid');

    return () => {
      active = false;
    };
  }, [fetchElevationProfile]);

  // District GeoJSON styling helper
  const applyDistrictStyles = useCallback((innerMap: google.maps.Map) => {
    const activeId = selectedDistrictIdRef.current;
    innerMap.data.setStyle((feature) => {
      const id = String(feature.getProperty('id') ?? '');
      const capacityPct = Number(feature.getProperty('capacityPct') ?? 65);
      const isSelected = activeId !== null && id === activeId;
      return {
        fillColor: getCapacityFillColor(capacityPct),
        fillOpacity: isSelected ? 0.36 : 0.16,
        strokeColor: isSelected ? '#0f172a' : getCapacityStrokeColor(capacityPct),
        strokeWeight: isSelected ? 3 : 1.5,
        strokeOpacity: isSelected ? 1 : 0.85,
        clickable: drawModeRef.current === 'static',
        zIndex: isSelected ? 4 : 1,
      };
    });
  }, []);

  // Select district from sidebar or GeoJSON click
  const handleSelectDistrict = useCallback(
    (feature: DistrictFeature) => {
      setSelectedDistrictId(feature.properties.id);
      selectedDistrictIdRef.current = feature.properties.id;

      const innerMap = mapElementRef.current?.innerMap;
      if (innerMap) {
        applyDistrictStyles(innerMap);
        const bounds = getDistrictBoundsLiteral(feature);
        innerMap.fitBounds(bounds, 48);
      }

      const pts = samplePolygonElevationLocations(feature.geometry.coordinates[0]);
      void fetchElevationProfile(pts, feature.properties.name);
    },
    [applyDistrictStyles, fetchElevationProfile],
  );

  const handleResetCitywide = useCallback(() => {
    setSelectedDistrictId(null);
    selectedDistrictIdRef.current = null;
    const innerMap = mapElementRef.current?.innerMap;
    if (innerMap) {
      applyDistrictStyles(innerMap);
      innerMap.panTo(INITIAL_CENTER);
      innerMap.setZoom(INITIAL_ZOOM);
    }
    void fetchElevationProfile(DEFAULT_ELEVATION_POINTS, 'NYC Baseline Grid');
  }, [applyDistrictStyles, fetchElevationProfile]);

  // Initialize innerMap GeoJSON Data Layer, Terra Draw, and deck.gl / Canvas Overlay
  useEffect(() => {
    const mapElement = mapElementRef.current;
    const innerMap = mapElement?.innerMap;
    if (!innerMap) return;

    let disposed = false;

    innerMap.setOptions({
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: true,
      zoomControl: true,
      clickableIcons: true,
    });

    // Add NYC Districts GeoJSON Data Layer
    const addedFeatures = innerMap.data.addGeoJson(NYC_DISTRICTS_GEOJSON);
    applyDistrictStyles(innerMap);

    const dataClickListener = innerMap.data.addListener(
      'click',
      (event: google.maps.Data.MouseEvent) => {
        if (drawModeRef.current !== 'static') return;
        const clickedId = String(event.feature.getProperty('id') ?? '');
        const matched = NYC_DISTRICTS_GEOJSON.features.find(
          (f) => f.properties.id === clickedId,
        );
        if (matched) {
          handleSelectDistrict(matched);
        }
      },
    );

    // Initialize Terra Draw with isolatedData: true so it never collides with innerMap.data
    let projectionListener: google.maps.MapsEventListener | null = null;

    const syncTerraDrawPolygons = (draw: TerraDraw, triggerElevation: boolean) => {
      const snapshot = draw.getSnapshot();
      const polys = snapshot
        .filter(
          (f): f is typeof f & { geometry: { type: 'Polygon'; coordinates: number[][][] } } =>
            f.geometry.type === 'Polygon' &&
            Array.isArray(f.geometry.coordinates?.[0]) &&
            f.geometry.coordinates[0].length >= 4,
        )
        .map((f) => f.geometry.coordinates);

      setCustomPolygons(polys);

      if (triggerElevation && polys.length > 0) {
        const ring = polys[polys.length - 1][0] ?? [];
        const pts = samplePolygonElevationLocations(ring);
        void fetchElevationProfile(pts, 'Custom Study Zone');
      }
    };

    const startTerraDraw = () => {
      if (disposed || terraDrawRef.current) return;
      try {
        const draw = new TerraDraw({
          adapter: new TerraDrawGoogleMapsAdapter({
            lib: google.maps,
            map: innerMap,
            coordinatePrecision: 9,
            forwardMapElementEvents: true,
            isolatedData: true,
          }),
          modes: [
            new TerraDrawPolygonMode({
              editable: true,
              styles: {
                fillColor: '#0284c7',
                fillOpacity: 0.22,
                outlineColor: '#0369a1',
                outlineWidth: 2,
                closingPointColor: '#0ea5e9',
                closingPointWidth: 5,
                closingPointOutlineColor: '#ffffff',
                closingPointOutlineWidth: 2,
              },
            }),
            new TerraDrawSelectMode({
              flags: {
                polygon: {
                  feature: {
                    draggable: true,
                    rotateable: true,
                    coordinates: {
                      midpoints: true,
                      draggable: true,
                      deletable: true,
                    },
                  },
                },
              },
            }),
          ],
        });

        draw.start();

        draw.on('finish', () => {
          if (disposed) return;
          syncTerraDrawPolygons(draw, true);
          draw.setMode('select');
          setDrawMode('select');
        });

        draw.on('change', () => {
          if (disposed) return;
          syncTerraDrawPolygons(draw, false);
        });

        terraDrawRef.current = draw;
      } catch {
        // Keep map operational even if adapter initialization encounters a transient state
      }
    };

    if (innerMap.getProjection()) {
      startTerraDraw();
    } else {
      projectionListener = google.maps.event.addListenerOnce(
        innerMap,
        'projection_changed',
        startTerraDraw,
      );
    }

    // Initialize WebGL2 deck.gl GoogleMapsOverlay OR graceful 2D Canvas fallback
    const canUseWebGL2 = isWebGL2Supported();
    let initializedDeck = false;
    if (canUseWebGL2) {
      try {
        const overlay = new GoogleMapsOverlay({
          interleaved: false,
          layers: [],
        });
        overlay.setMap(innerMap);
        deckOverlayRef.current = overlay;
        setOverlayEngine('deckgl');
        initializedDeck = true;
      } catch {
        initializedDeck = false;
      }
    }

    if (!initializedDeck) {
      const fallback = createCanvasSensorFallbackOverlay(
        google.maps,
        NYC_SENSORS,
        'scatterplot',
      );
      fallback.setMap(innerMap);
      canvasOverlayRef.current = fallback;
      setOverlayEngine('canvas-fallback');
    }

    setMapReady(true);

    return () => {
      disposed = true;
      dataClickListener.remove();
      projectionListener?.remove();
      for (const f of addedFeatures) {
        innerMap.data.remove(f);
      }
      if (terraDrawRef.current) {
        try {
          terraDrawRef.current.stop();
        } catch {
          // ignore cleanup errors
        }
        terraDrawRef.current = null;
      }
      if (deckOverlayRef.current) {
        try {
          deckOverlayRef.current.setMap(null);
          deckOverlayRef.current.finalize();
        } catch {
          // ignore cleanup errors
        }
        deckOverlayRef.current = null;
      }
      if (canvasOverlayRef.current) {
        canvasOverlayRef.current.setMap(null);
        canvasOverlayRef.current = null;
      }
    };
  }, [applyDistrictStyles, fetchElevationProfile, handleSelectDistrict]);

  // Synchronize deck.gl / Canvas Fallback layers when mode or active scope changes
  useEffect(() => {
    if (!mapReady) return;

    if (deckOverlayRef.current) {
      const layers =
        deckMode === 'scatterplot'
          ? [
              new ScatterplotLayer<SensorPoint>({
                id: 'nyc-infrastructure-scatterplot',
                data: NYC_SENSORS,
                pickable: false,
                stroked: true,
                filled: true,
                radiusScale: 1,
                radiusMinPixels: 2.5,
                radiusMaxPixels: 9,
                lineWidthMinPixels: 0.5,
                getPosition: (d) => [d.lng, d.lat],
                getRadius: (d) =>
                  !highlightedSensorIds || highlightedSensorIds.has(d.id)
                    ? 40 + d.capacityLoad * 0.5
                    : 24,
                getFillColor: (d) =>
                  getScatterColor(
                    d.capacityLoad,
                    Boolean(highlightedSensorIds && !highlightedSensorIds.has(d.id)),
                  ),
                getLineColor: [15, 23, 42, 90],
                updateTriggers: {
                  getRadius: [selectedDistrictId, customPolygons.length],
                  getFillColor: [selectedDistrictId, customPolygons.length],
                },
              }),
            ]
          : [
              new HexagonLayer<SensorPoint>({
                id: 'nyc-infrastructure-hexagon',
                data: activeSensors,
                pickable: false,
                extruded: true,
                radius: 210,
                elevationScale: 6,
                coverage: 0.85,
                colorRange: HEX_COLOR_RANGE,
                getPosition: (d) => [d.lng, d.lat],
                getColorWeight: (d) => d.capacityLoad,
                colorAggregation: 'MEAN',
                getElevationWeight: (d) => d.throughputKw,
                elevationAggregation: 'SUM',
              }),
            ];

      deckOverlayRef.current.setProps({ layers });
    } else if (canvasOverlayRef.current) {
      canvasOverlayRef.current.update(NYC_SENSORS, deckMode, highlightedSensorIds);
    }
  }, [
    activeSensors,
    customPolygons.length,
    deckMode,
    highlightedSensorIds,
    mapReady,
    selectedDistrictId,
  ]);

  // Synchronize GeoJSON Data Layer visibility & clickability
  useEffect(() => {
    const innerMap = mapElementRef.current?.innerMap;
    if (!innerMap) return;
    innerMap.data.setMap(showGeoJson ? innerMap : null);
    applyDistrictStyles(innerMap);
  }, [applyDistrictStyles, drawMode, showGeoJson]);

  // Basemap switcher
  const handleBasemapChange = useCallback((nextBasemap: BasemapType) => {
    setBasemap(nextBasemap);
    const innerMap = mapElementRef.current?.innerMap;
    if (innerMap) {
      innerMap.setMapTypeId(nextBasemap);
    }
  }, []);

  // Terra Draw mode controls
  const handleSetDrawMode = useCallback((mode: DrawMode) => {
    setDrawMode(mode);
    const draw = terraDrawRef.current;
    if (!draw) return;
    try {
      draw.setMode(mode);
    } catch {
      // ignore if mode transition is redundant
    }
  }, []);

  const handleClearDrawZone = useCallback(() => {
    const draw = terraDrawRef.current;
    if (draw) {
      try {
        draw.clear();
        draw.setMode('static');
      } catch {
        // ignore
      }
    }
    setDrawMode('static');
    setCustomPolygons([]);
    if (selectedDistrict) {
      const pts = samplePolygonElevationLocations(selectedDistrict.geometry.coordinates[0]);
      void fetchElevationProfile(pts, selectedDistrict.properties.name);
    } else {
      void fetchElevationProfile(DEFAULT_ELEVATION_POINTS, 'NYC Baseline Grid');
    }
  }, [fetchElevationProfile, selectedDistrict]);

  // Live PlaceAutocompleteElement selection
  const handleAutocompleteSelect = useCallback(
    async (
      event: google.maps.places.PlaceAutocompleteElementEventMap['gmp-select'],
    ) => {
      try {
        const place = event.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'location', 'formattedAddress'],
        });
        if (!place.location) return;
        const lat = place.location.lat();
        const lng = place.location.lng();
        const nextPin: CivicPlace = {
          id: place.id ?? `search-${Date.now()}`,
          displayName: place.displayName ?? 'Selected Location',
          formattedAddress: place.formattedAddress ?? 'New York, NY',
          location: { lat, lng },
          types: ['searched_location'],
        };
        setSearchedPin(nextPin);
        setSelectedPlaceId(nextPin.id);

        const innerMap = mapElementRef.current?.innerMap;
        if (innerMap) {
          innerMap.panTo({ lat, lng });
          innerMap.setZoom(15);
        }
        void fetchElevationProfile([{ lat, lng }], nextPin.displayName);
      } catch {
        // ignore transient selection cancel
      }
    },
    [fetchElevationProfile],
  );

  const handleSelectPlace = useCallback(
    (place: CivicPlace) => {
      setSelectedPlaceId(place.id);
      const innerMap = mapElementRef.current?.innerMap;
      if (innerMap) {
        innerMap.panTo(place.location);
        innerMap.setZoom(15);
      }
      void fetchElevationProfile([place.location], place.displayName);
    },
    [fetchElevationProfile],
  );

  const combinedMarkers = useMemo(() => {
    if (!searchedPin) return civicPlaces;
    const exists = civicPlaces.some((p) => p.id === searchedPin.id);
    return exists ? civicPlaces : [searchedPin, ...civicPlaces];
  }, [civicPlaces, searchedPin]);

  return (
    <div className="workbench-shell">
      <header className="workbench-header" data-testid="workbench-header">
        <div className="brand-group">
          <span className="brand-badge" aria-hidden="true">
            GIS
          </span>
          <div className="brand-title-wrap">
            <h1 className="brand-title">NYC Spatial Intelligence Workbench</h1>
            <span className="brand-subtitle">
              GeoJSON Districts · deck.gl Analytics · Terra Draw · Elevation
            </span>
          </div>
        </div>

        <div className="header-controls">
          <div className="autocomplete-wrap">
            <gmp-place-autocomplete
              placeholder="Jump to NYC address or hub..."
              locationBias={NYC_LOCATION_BIAS}
              internalUsageAttributionIds={ATTRIBUTION_IDS}
              ongmp-select={handleAutocompleteSelect}
            />
          </div>

          <div
            className="segmented-group"
            data-testid="basemap-switcher"
            role="group"
            aria-label="Basemap switcher"
          >
            {(['roadmap', 'satellite', 'hybrid', 'terrain'] as BasemapType[]).map((type) => (
              <button
                key={type}
                type="button"
                data-testid={`basemap-btn-${type}`}
                className={`seg-btn ${basemap === type ? 'active' : ''}`}
                onClick={() => handleBasemapChange(type)}
              >
                {type.charAt(0).toUpperCase() + type.slice(1)}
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
              className={`seg-btn ${deckMode === 'scatterplot' ? 'active' : ''}`}
              onClick={() => setDeckMode('scatterplot')}
            >
              Scatterplot
            </button>
            <button
              type="button"
              data-testid="deckgl-mode-hexagon"
              className={`seg-btn ${deckMode === 'hexagon' ? 'active' : ''}`}
              onClick={() => setDeckMode('hexagon')}
            >
              Hexagon
            </button>
            <button
              type="button"
              data-testid="toggle-geojson-btn"
              className={`geojson-toggle-btn ${showGeoJson ? 'active' : ''}`}
              onClick={() => setShowGeoJson((prev) => !prev)}
            >
              {showGeoJson ? 'Districts On' : 'Districts Off'}
            </button>
          </div>
        </div>
      </header>

      <div className="workbench-workspace">
        <aside className="workbench-sidebar">
          {/* 1. Zone Analytics KPI Card */}
          <section className="panel-card" data-testid="zone-analytics-panel">
            <div className="panel-header">
              <h2 className="panel-title">Zone Analytics</h2>
              <span className={`scope-pill ${zoneMetrics.scopeType}`}>
                {zoneMetrics.scopeLabel}
              </span>
            </div>

            <div className="kpi-grid">
              <div className="kpi-cell">
                <div className="kpi-label">Filtered Sensors</div>
                <div className="kpi-value">{zoneMetrics.sensorCount.toLocaleString()}</div>
                <div className="kpi-sub">of {NYC_SENSORS.length.toLocaleString()} total</div>
              </div>
              <div className="kpi-cell">
                <div className="kpi-label">Avg Capacity Load</div>
                <div className="kpi-value">{zoneMetrics.avgCapacityLoad}%</div>
                <div className="kpi-sub">Peak {zoneMetrics.peakCapacityLoad}%</div>
              </div>
              <div className="kpi-cell">
                <div className="kpi-label">Study Area</div>
                <div className="kpi-value">{zoneMetrics.areaKm2} km²</div>
                <div className="kpi-sub">{zoneMetrics.totalThroughputMw} MW load</div>
              </div>
              <div className="kpi-cell">
                <div className="kpi-label">High-Load Nodes (≥80%)</div>
                <div className="kpi-value">{zoneMetrics.highLoadCount.toLocaleString()}</div>
                <div className="kpi-sub">Active threshold</div>
              </div>
            </div>
          </section>

          {/* 2. Terrain Elevation Inspector */}
          <section className="panel-card" data-testid="elevation-inspector-card">
            <div className="panel-header">
              <h2 className="panel-title">Terrain Elevation</h2>
              <button
                type="button"
                data-testid="sample-elevation-btn"
                className="action-btn"
                disabled={elevationSummary.status === 'loading'}
                onClick={handleManualSampleElevation}
              >
                {elevationSummary.status === 'loading' ? 'Sampling...' : 'Sample Terrain'}
              </button>
            </div>

            <div className="elevation-grid">
              <div className="kpi-cell">
                <div className="kpi-label">Min</div>
                <div className="kpi-value">
                  {elevationSummary.minMeters !== null
                    ? `${elevationSummary.minMeters}m`
                    : '--'}
                </div>
              </div>
              <div className="kpi-cell">
                <div className="kpi-label">Mean</div>
                <div className="kpi-value">
                  {elevationSummary.meanMeters !== null
                    ? `${elevationSummary.meanMeters}m`
                    : '--'}
                </div>
              </div>
              <div className="kpi-cell">
                <div className="kpi-label">Max</div>
                <div className="kpi-value">
                  {elevationSummary.maxMeters !== null
                    ? `${elevationSummary.maxMeters}m`
                    : '--'}
                </div>
              </div>
            </div>

            <div className="elevation-note">
              {elevationSummary.status === 'ok' ? (
                <>
                  Source: <strong>{elevationSummary.sourceLabel}</strong> ·{' '}
                  {elevationSummary.samples.length} pts · Resolution{' '}
                  {elevationSummary.resolutionMeters}m
                </>
              ) : elevationSummary.status === 'loading' ? (
                <>Querying Google Maps Elevation API via /api/elevation...</>
              ) : (
                <>{elevationSummary.message ?? 'Click Sample Terrain to inspect LMSL elevation.'}</>
              )}
            </div>
          </section>

          {/* 3. NYC District Capacity Directory */}
          <section className="panel-card">
            <div className="panel-header">
              <h2 className="panel-title">NYC District Capacity</h2>
              {selectedDistrictId && (
                <button
                  type="button"
                  className="reset-link-btn"
                  onClick={handleResetCitywide}
                >
                  Reset Citywide
                </button>
              )}
            </div>

            <div className="district-list" data-testid="district-selector-list">
              {NYC_DISTRICTS_GEOJSON.features.map((feature) => {
                const { id, name, borough, capacityPct, capacityMw, substationCount } =
                  feature.properties;
                const isSelected = selectedDistrictId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`district-item ${isSelected ? 'selected' : ''}`}
                    onClick={() => handleSelectDistrict(feature)}
                  >
                    <div className="district-item-left">
                      <span
                        className="district-swatch"
                        style={{ backgroundColor: getCapacityFillColor(capacityPct) }}
                      />
                      <div style={{ minWidth: 0 }}>
                        <div className="district-name">{name}</div>
                        <div className="district-meta">
                          {borough} · {capacityMw} MW · {substationCount} substations
                        </div>
                      </div>
                    </div>
                    <span className="district-load">{capacityPct}%</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4. Live NYC Civic Reference Hubs */}
          <section className="panel-card" data-testid="live-places-panel">
            <div className="panel-header">
              <h2 className="panel-title">Live NYC Civic Hubs</h2>
              <span className="kpi-sub">Places API (New)</span>
            </div>

            {placesStatus === 'loading' ? (
              <div className="elevation-note">Fetching NYC civic transit hubs...</div>
            ) : placesStatus === 'unavailable' ? (
              <div className="elevation-note">{placesNote}</div>
            ) : (
              <div className="places-list">
                {civicPlaces.map((place) => (
                  <button
                    key={place.id}
                    type="button"
                    className="place-item"
                    onClick={() => handleSelectPlace(place)}
                  >
                    <div className="place-name">{place.displayName}</div>
                    <div className="place-address">{place.formattedAddress}</div>
                  </button>
                ))}
              </div>
            )}
          </section>
        </aside>

        <main className="workbench-map-pane">
          <div className="map-canvas" data-testid="map-canvas">
            <gmp-map
              ref={mapElementRef}
              mapId="DEMO_MAP_ID"
              center={INITIAL_CENTER}
              zoom={INITIAL_ZOOM}
              internalUsageAttributionIds={ATTRIBUTION_IDS}
              style={{ width: '100%', height: '100%' }}
            >
              {combinedMarkers.map((place) => (
                <CivicMarker
                  key={place.id}
                  place={place}
                  isSelected={selectedPlaceId === place.id}
                  onSelect={handleSelectPlace}
                />
              ))}
            </gmp-map>
          </div>

          {/* Floating Top-Left Terra Draw Toolbar */}
          <div
            className="terradraw-toolbar"
            data-testid="terradraw-toolbar"
            role="toolbar"
            aria-label="Terra Draw study zone tools"
          >
            <span className="toolbar-label">Study Zone</span>
            <button
              type="button"
              data-testid="terradraw-polygon-btn"
              className={`td-btn ${drawMode === 'polygon' ? 'active' : ''}`}
              onClick={() => handleSetDrawMode('polygon')}
            >
              Draw Polygon
            </button>
            <button
              type="button"
              data-testid="terradraw-select-btn"
              className={`td-btn ${drawMode === 'select' ? 'active' : ''}`}
              onClick={() => handleSetDrawMode('select')}
            >
              Select / Edit
            </button>
            <button
              type="button"
              data-testid="terradraw-clear-btn"
              className="td-btn danger"
              onClick={handleClearDrawZone}
            >
              Clear Zone
            </button>
          </div>

          {/* Floating Bottom-Left Capacity & Overlay Legend */}
          <div className="map-legend">
            <div className="legend-title">Capacity Load Scale</div>
            <div className="legend-scale">
              <span className="legend-item">
                <span className="legend-dot" style={{ background: '#059669' }} />
                &lt;60%
              </span>
              <span className="legend-item">
                <span className="legend-dot" style={{ background: '#d97706' }} />
                60–74%
              </span>
              <span className="legend-item">
                <span className="legend-dot" style={{ background: '#ea580c' }} />
                75–87%
              </span>
              <span className="legend-item">
                <span className="legend-dot" style={{ background: '#dc2626' }} />
                ≥88%
              </span>
            </div>
            <div className="legend-status">
              Overlay:{' '}
              <strong>
                {overlayEngine === 'deckgl'
                  ? `deck.gl (${deckMode})`
                  : `2D Canvas Fallback (${deckMode})`}
              </strong>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

export function SpatialWorkbench({ hasApiKey }: SpatialWorkbenchProps) {
  if (!hasApiKey) {
    return (
      <div className="workbench-shell">
        <header className="workbench-header" data-testid="workbench-header">
          <div className="brand-group">
            <span className="brand-badge" aria-hidden="true">
              GIS
            </span>
            <div className="brand-title-wrap">
              <h1 className="brand-title">NYC Spatial Intelligence Workbench</h1>
              <span className="brand-subtitle">
                Configuration Required · Google Maps Platform API Key
              </span>
            </div>
          </div>
        </header>
        <div className="map-loading-fallback">
          <div className="error-card">
            <h2 style={{ margin: '0 0 8px', fontSize: 16 }}>
              Configure NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
            </h2>
            <p style={{ margin: '0 0 10px', fontSize: 13, color: '#475569', lineHeight: 1.5 }}>
              Copy <code>.env.example</code> to <code>.env.local</code> and set{' '}
              <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> to launch the interactive NYC map,
              GeoJSON district layers, deck.gl overlays, Terra Draw study zones, Places API (New),
              and Elevation API inspector.
            </p>
            <p style={{ margin: 0, fontSize: 12, color: '#64748b' }}>
              Need a zero-billing prototype key? Get a free Maps Demo Key at{' '}
              <a
                href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
                target="_blank"
                rel="noreferrer"
              >
                mapsplatform.google.com/maps-demo-key
              </a>
              .
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <MapsErrorBoundary>
      <MapsLibraryLoader
        libraries={LIBRARIES}
        fallback={
          <div className="map-loading-fallback">
            <div>Initializing NYC Spatial Intelligence Workbench...</div>
          </div>
        }
      >
        <WorkbenchInner />
      </MapsLibraryLoader>
    </MapsErrorBoundary>
  );
}
