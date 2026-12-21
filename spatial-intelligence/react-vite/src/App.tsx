import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  MapsLibraryLoader,
  MapsSetup,
  useMapsLibrary,
  type LibraryName,
} from '@googlemaps/react';
import { MapsErrorBoundary } from './components/MapsErrorBoundary';
import { WorkbenchHeader } from './components/WorkbenchHeader';
import { AnalyticsSidebar } from './components/AnalyticsSidebar';
import { SpatialMapView } from './components/SpatialMapView';
import {
  CITYWIDE_AREA_SQ_METERS,
  NYC_DISTRICTS_GEOJSON,
  NYC_ELEVATION_CORRIDOR_POINTS,
  NYC_SENSOR_POINTS,
} from './data/nycSpatialData';
import type {
  BasemapType,
  CivicPlaceHub,
  DeckLayerMode,
  ElevationProfileResult,
  TerraDrawMode,
  ZoneAnalyticsSummary,
} from './types/spatial';
import {
  computePolygonAreaSqMeters,
  isPointInPolygon,
  samplePolygonElevationPoints,
  summarizeSensors,
} from './utils/spatial';

const API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();
const HAS_API_KEY = API_KEY.length > 0;

const MAPS_OPTIONS = {
  key: API_KEY,
  v: 'weekly',
  solutionChannel: 'gmp_git_agentsamples_v1.0.0',
};

const LIBRARIES: LibraryName[] = [
  'core',
  'maps',
  'marker',
  'places',
  'elevation',
];

const SEED_SEARCH_QUERY = 'New York City civic transit hub';
const NYC_CENTER: google.maps.LatLngLiteral = { lat: 40.73061, lng: -73.98661 };

interface WorkbenchCoreProps {
  mapsReady: boolean;
  civicPlaces: CivicPlaceHub[];
  placesStatus: 'idle' | 'loading' | 'ready' | 'unavailable' | 'error';
  placesError?: string;
  elevation: ElevationProfileResult;
  onRequestElevationSample: (
    locations: google.maps.LatLngLiteral[],
    scopeLabel: string,
  ) => void;
}

function WorkbenchCore({
  mapsReady,
  civicPlaces,
  placesStatus,
  placesError,
  elevation,
  onRequestElevationSample,
}: WorkbenchCoreProps) {
  const [basemap, setBasemap] = useState<BasemapType>('roadmap');
  const [deckMode, setDeckMode] = useState<DeckLayerMode>('scatterplot');
  const [showGeoJson, setShowGeoJson] = useState(true);
  const [selectedDistrictId, setSelectedDistrictId] = useState<string | null>(
    null,
  );
  const [customPolygon, setCustomPolygon] = useState<number[][][] | null>(null);
  const [clearPolygonSignal, setClearPolygonSignal] = useState(0);
  const [drawMode, setDrawMode] = useState<TerraDrawMode>('static');
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [jumpedPlace, setJumpedPlace] = useState<{
    place: CivicPlaceHub;
    viewport?: google.maps.LatLngBounds | null;
    nonce: number;
  } | null>(null);

  const selectedDistrict = useMemo(
    () =>
      NYC_DISTRICTS_GEOJSON.features.find(
        (f) => f.properties.id === selectedDistrictId,
      ) ?? null,
    [selectedDistrictId],
  );

  const filteredSensors = useMemo(() => {
    if (customPolygon) {
      return NYC_SENSOR_POINTS.filter((pt) =>
        isPointInPolygon(pt.lng, pt.lat, customPolygon),
      );
    }
    if (selectedDistrictId) {
      return NYC_SENSOR_POINTS.filter(
        (pt) => pt.districtId === selectedDistrictId,
      );
    }
    return NYC_SENSOR_POINTS;
  }, [customPolygon, selectedDistrictId]);

  const analytics: ZoneAnalyticsSummary = useMemo(() => {
    const metrics = summarizeSensors(filteredSensors);
    if (customPolygon) {
      return {
        scopeType: 'custom-zone',
        scopeLabel: 'Custom Terra Draw Study Zone',
        scopeSubtitle: 'Point-in-polygon live telemetry slice',
        areaSqMeters: computePolygonAreaSqMeters(customPolygon),
        ...metrics,
      };
    }
    if (selectedDistrict) {
      const p = selectedDistrict.properties;
      return {
        scopeType: 'district',
        scopeLabel: p.name,
        scopeSubtitle: `${p.code} • ${p.borough} • ${p.status} Load`,
        areaSqMeters: computePolygonAreaSqMeters(
          selectedDistrict.geometry.coordinates,
        ),
        ...metrics,
      };
    }
    return {
      scopeType: 'citywide',
      scopeLabel: 'New York City Metro Grid',
      scopeSubtitle: `${NYC_DISTRICTS_GEOJSON.features.length} GeoJSON infrastructure districts`,
      areaSqMeters: CITYWIDE_AREA_SQ_METERS,
      ...metrics,
    };
  }, [filteredSensors, customPolygon, selectedDistrict]);

  const getCurrentElevationTarget = useCallback((): {
    locations: google.maps.LatLngLiteral[];
    scopeLabel: string;
  } => {
    if (customPolygon) {
      return {
        locations: samplePolygonElevationPoints(customPolygon, 14),
        scopeLabel: 'Custom Terra Draw Study Zone',
      };
    }
    if (selectedDistrict) {
      return {
        locations: samplePolygonElevationPoints(
          selectedDistrict.geometry.coordinates,
          12,
        ),
        scopeLabel: selectedDistrict.properties.name,
      };
    }
    return {
      locations: NYC_ELEVATION_CORRIDOR_POINTS,
      scopeLabel: 'NYC Metro Corridor',
    };
  }, [customPolygon, selectedDistrict]);

  const handleSampleElevation = useCallback(() => {
    const target = getCurrentElevationTarget();
    onRequestElevationSample(target.locations, target.scopeLabel);
  }, [getCurrentElevationTarget, onRequestElevationSample]);

  const handleSelectDistrict = useCallback(
    (districtId: string | null) => {
      if (customPolygon) {
        setCustomPolygon(null);
        setClearPolygonSignal((n) => n + 1);
      }
      setDrawMode('static');
      setSelectedDistrictId(districtId);

      const targetDistrict = NYC_DISTRICTS_GEOJSON.features.find(
        (f) => f.properties.id === districtId,
      );
      if (targetDistrict) {
        onRequestElevationSample(
          samplePolygonElevationPoints(
            targetDistrict.geometry.coordinates,
            12,
          ),
          targetDistrict.properties.name,
        );
      } else {
        onRequestElevationSample(
          NYC_ELEVATION_CORRIDOR_POINTS,
          'NYC Metro Corridor',
        );
      }
    },
    [customPolygon, onRequestElevationSample],
  );

  const handleCustomPolygonChange = useCallback(
    (coords: number[][][] | null) => {
      setCustomPolygon(coords);
      if (coords) {
        setSelectedDistrictId(null);
        onRequestElevationSample(
          samplePolygonElevationPoints(coords, 14),
          'Custom Terra Draw Study Zone',
        );
      } else {
        onRequestElevationSample(
          NYC_ELEVATION_CORRIDOR_POINTS,
          'NYC Metro Corridor',
        );
      }
    },
    [onRequestElevationSample],
  );

  const handlePlaceJump = useCallback(
    (place: CivicPlaceHub, viewport?: google.maps.LatLngBounds | null) => {
      setSelectedPlaceId(null);
      setJumpedPlace((prev) => ({
        place,
        viewport,
        nonce: (prev?.nonce ?? 0) + 1,
      }));
    },
    [],
  );

  const handleSelectCivicPlace = useCallback((place: CivicPlaceHub) => {
    setSelectedPlaceId(place.id);
  }, []);

  return (
    <div className="workbench-shell">
      <WorkbenchHeader
        mapsReady={mapsReady}
        basemap={basemap}
        onBasemapChange={setBasemap}
        deckMode={deckMode}
        onDeckModeChange={setDeckMode}
        showGeoJson={showGeoJson}
        onToggleGeoJson={() => setShowGeoJson((v) => !v)}
        onPlaceJump={handlePlaceJump}
      />

      <div className="workbench-body">
        <AnalyticsSidebar
          analytics={analytics}
          elevation={elevation}
          onSampleElevation={handleSampleElevation}
          districts={NYC_DISTRICTS_GEOJSON.features}
          selectedDistrictId={selectedDistrictId}
          onSelectDistrict={handleSelectDistrict}
          civicPlaces={civicPlaces}
          placesStatus={placesStatus}
          placesError={placesError}
          selectedPlaceId={selectedPlaceId}
          onSelectCivicPlace={handleSelectCivicPlace}
        />

        <SpatialMapView
          mapsReady={mapsReady}
          basemap={basemap}
          deckMode={deckMode}
          showGeoJson={showGeoJson}
          sensors={filteredSensors}
          selectedDistrictId={selectedDistrictId}
          onSelectDistrict={handleSelectDistrict}
          drawMode={drawMode}
          onDrawModeChange={setDrawMode}
          onCustomPolygonChange={handleCustomPolygonChange}
          clearPolygonSignal={clearPolygonSignal}
          civicPlaces={civicPlaces}
          selectedPlaceId={selectedPlaceId}
          onSelectCivicPlace={handleSelectCivicPlace}
          jumpedPlace={jumpedPlace}
        />
      </div>
    </div>
  );
}

function LiveMapsWorkbench() {
  const placesLib = useMapsLibrary('places');
  const elevationLib = useMapsLibrary('elevation');

  const [civicPlaces, setCivicPlaces] = useState<CivicPlaceHub[]>([]);
  const [placesStatus, setPlacesStatus] = useState<
    'idle' | 'loading' | 'ready' | 'unavailable' | 'error'
  >('loading');
  const [placesError, setPlacesError] = useState<string | undefined>(undefined);

  const [elevation, setElevation] = useState<ElevationProfileResult>({
    status: 'loading',
    scopeLabel: 'NYC Metro Corridor',
    minMeters: null,
    meanMeters: null,
    maxMeters: null,
    resolutionMeters: null,
    samples: [],
  });

  // StrictMode & retry-loop guards
  const placesInFlightRef = useRef<Promise<void> | null>(null);
  const placesSettledRef = useRef(false);
  const elevationSeqRef = useRef(0);
  const initialElevationDoneRef = useRef(false);

  // Seed Places API (New) query once
  useEffect(() => {
    if (!placesLib || placesSettledRef.current) return;
    let active = true;

    const runSearch = async () => {
      if (!placesInFlightRef.current) {
        setPlacesStatus('loading');
        placesInFlightRef.current = (async () => {
          const { places } = await placesLib.Place.searchByText({
            textQuery: SEED_SEARCH_QUERY,
            fields: [
              'id',
              'displayName',
              'formattedAddress',
              'location',
              'types',
            ],
            locationBias: { center: NYC_CENTER, radius: 18000 },
            maxResultCount: 6,
          });
          if (!active) return;
          const mapped: CivicPlaceHub[] = [];
          for (const place of places) {
            if (!place.location) continue;
            mapped.push({
              id: place.id,
              displayName: place.displayName ?? 'NYC Civic Hub',
              formattedAddress: place.formattedAddress ?? 'New York, NY',
              location: {
                lat: place.location.lat(),
                lng: place.location.lng(),
              },
              types: place.types ?? [],
            });
          }
          placesSettledRef.current = true;
          setCivicPlaces(mapped);
          setPlacesStatus('ready');
        })();
      }

      try {
        await placesInFlightRef.current;
      } catch (err) {
        if (!active) return;
        placesSettledRef.current = true;
        setPlacesStatus('error');
        setPlacesError(
          err instanceof Error
            ? err.message
            : 'Places API (New) search unavailable.',
        );
      }
    };

    void runSearch();

    return () => {
      active = false;
    };
  }, [placesLib]);

  const sampleElevation = useCallback(
    async (locations: google.maps.LatLngLiteral[], scopeLabel: string) => {
      if (!elevationLib || locations.length === 0) return;

      const seq = ++elevationSeqRef.current;
      setElevation((prev) => ({
        ...prev,
        status: 'loading',
        scopeLabel,
        errorMessage: undefined,
      }));

      try {
        const service = new elevationLib.ElevationService();
        const { results } = await service.getElevationForLocations({
          locations,
        });

        if (seq !== elevationSeqRef.current) return;

        const samples = results
          .filter((r) => typeof r.elevation === 'number')
          .map((r, idx) => ({
            lat: r.location?.lat() ?? locations[idx]?.lat ?? NYC_CENTER.lat,
            lng: r.location?.lng() ?? locations[idx]?.lng ?? NYC_CENTER.lng,
            elevationMeters: r.elevation,
            resolutionMeters: r.resolution ?? 0,
          }));

        if (samples.length === 0) {
          setElevation({
            status: 'error',
            scopeLabel,
            minMeters: null,
            meanMeters: null,
            maxMeters: null,
            resolutionMeters: null,
            samples: [],
            errorMessage: 'Elevation API returned zero samples.',
          });
          return;
        }

        const elevations = samples.map((s) => s.elevationMeters);
        const minMeters = Math.min(...elevations);
        const maxMeters = Math.max(...elevations);
        const meanMeters =
          elevations.reduce((sum, val) => sum + val, 0) / elevations.length;
        const validResolutions = samples
          .map((s) => s.resolutionMeters)
          .filter((r) => r > 0);
        const resolutionMeters =
          validResolutions.length > 0
            ? validResolutions.reduce((sum, r) => sum + r, 0) /
              validResolutions.length
            : null;

        setElevation({
          status: 'ready',
          scopeLabel,
          minMeters,
          meanMeters,
          maxMeters,
          resolutionMeters,
          samples,
        });
      } catch (err) {
        if (seq !== elevationSeqRef.current) return;
        setElevation({
          status: 'error',
          scopeLabel,
          minMeters: null,
          meanMeters: null,
          maxMeters: null,
          resolutionMeters: null,
          samples: [],
          errorMessage:
            err instanceof Error
              ? err.message
              : 'Elevation API request failed.',
        });
      }
    },
    [elevationLib],
  );

  // Initial citywide elevation sample once
  useEffect(() => {
    if (!elevationLib || initialElevationDoneRef.current) return;
    initialElevationDoneRef.current = true;
    void sampleElevation(NYC_ELEVATION_CORRIDOR_POINTS, 'NYC Metro Corridor');
  }, [elevationLib, sampleElevation]);

  const handleRequestElevationSample = useCallback(
    (locations: google.maps.LatLngLiteral[], scopeLabel: string) => {
      void sampleElevation(locations, scopeLabel);
    },
    [sampleElevation],
  );

  return (
    <WorkbenchCore
      mapsReady
      civicPlaces={civicPlaces}
      placesStatus={placesStatus}
      placesError={placesError}
      elevation={elevation}
      onRequestElevationSample={handleRequestElevationSample}
    />
  );
}

function WorkbenchFallbackShell({ loading }: { loading: boolean }) {
  const noopElevation = useCallback(() => {}, []);
  const elevationState: ElevationProfileResult = {
    status: loading ? 'loading' : 'unavailable',
    scopeLabel: 'NYC Metro Corridor',
    minMeters: null,
    meanMeters: null,
    maxMeters: null,
    resolutionMeters: null,
    samples: [],
    errorMessage: loading
      ? 'Loading Google Maps Elevation library...'
      : 'Configure VITE_GOOGLE_MAPS_API_KEY in .env.local to sample terrain elevation.',
  };

  return (
    <WorkbenchCore
      mapsReady={false}
      civicPlaces={[]}
      placesStatus={loading ? 'loading' : 'unavailable'}
      elevation={elevationState}
      onRequestElevationSample={noopElevation}
    />
  );
}

export default function App() {
  if (!HAS_API_KEY) {
    return <WorkbenchFallbackShell loading={false} />;
  }

  return (
    <>
      <MapsSetup options={MAPS_OPTIONS} />
      <MapsErrorBoundary>
        <MapsLibraryLoader
          libraries={LIBRARIES}
          fallback={<WorkbenchFallbackShell loading />}
        >
          <LiveMapsWorkbench />
        </MapsLibraryLoader>
      </MapsErrorBoundary>
    </>
  );
}
