import { useCallback, useMemo, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { AuditMapCanvas } from './components/AuditMapCanvas';
import { HeaderBar } from './components/HeaderBar';
import { OperationsSidebar } from './components/OperationsSidebar';
import {
  PRESEEDED_GEOFENCES,
  SEED_SEARCH_QUERY,
  WORKER_PRESETS,
} from './data/austinSeedData';
import { useAuditRouter } from './hooks/useAuditRouter';
import { useGeofenceAndGeocoding } from './hooks/useGeofenceAndGeocoding';
import type {
  ClockInRecord,
  GeofenceZone,
  TerraDrawMode,
} from './types/geofencing';

interface AuditWorkspaceProps {
  hasApiKey: boolean;
}

function getPolygonCentroid(
  paths: google.maps.LatLngLiteral[],
): google.maps.LatLngLiteral {
  if (paths.length === 0) {
    return { lat: 30.2672, lng: -97.7431 };
  }
  const sum = paths.reduce(
    (acc, pt) => ({ lat: acc.lat + pt.lat, lng: acc.lng + pt.lng }),
    { lat: 0, lng: 0 },
  );
  return {
    lat: sum.lat / paths.length,
    lng: sum.lng / paths.length,
  };
}

function AuditWorkspace({ hasApiKey }: AuditWorkspaceProps) {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    WORKER_PRESETS[0].id,
  );
  const [drawnZones, setDrawnZones] = useState<GeofenceZone[]>([]);
  const [drawMode, setDrawMode] = useState<TerraDrawMode>('static');
  const [clearTrigger, setClearTrigger] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState<string>(SEED_SEARCH_QUERY);
  const [selectedStopId, setSelectedStopId] = useState<string | null>(null);
  const [clockInRecord, setClockInRecord] = useState<ClockInRecord | null>(null);
  const [focusTarget, setFocusTarget] = useState<{
    center: google.maps.LatLngLiteral;
    zoom?: number;
    seq: number;
  } | null>(null);

  const selectedPreset = useMemo(
    () =>
      WORKER_PRESETS.find((preset) => preset.id === selectedPresetId) ??
      WORKER_PRESETS[0],
    [selectedPresetId],
  );

  const workerPosition = selectedPreset.position;

  const allGeofences = useMemo(
    () => [...PRESEEDED_GEOFENCES, ...drawnZones],
    [drawnZones],
  );

  const {
    matchedZone,
    isInsideGeofence,
    workerAddress,
    isGeocoding,
    geocodeError,
  } = useGeofenceAndGeocoding(workerPosition, allGeofences);

  const {
    orderedStops,
    routeSummary,
    isSearching,
    isRouting,
    routerError,
    searchSites,
    optimizeFromOrigin,
  } = useAuditRouter(workerPosition);

  const handleSelectPreset = useCallback(
    (presetId: string) => {
      setSelectedPresetId(presetId);
      setClockInRecord(null);
      const next = WORKER_PRESETS.find((p) => p.id === presetId);
      if (next) {
        setFocusTarget((prev) => ({
          center: next.position,
          seq: (prev?.seq ?? 0) + 1,
        }));
      }
    },
    [],
  );

  const handleClockIn = useCallback(() => {
    if (!isInsideGeofence || !matchedZone) return;
    setClockInRecord({
      timestamp: new Date().toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
      zoneName: matchedZone.name,
      address: workerAddress,
      position: workerPosition,
    });
  }, [isInsideGeofence, matchedZone, workerAddress, workerPosition]);

  const handleClearDrawn = useCallback(() => {
    setClearTrigger((prev) => prev + 1);
    setDrawnZones([]);
  }, []);

  const handleFocusZone = useCallback((zone: GeofenceZone) => {
    setFocusTarget((prev) => ({
      center: getPolygonCentroid(zone.paths),
      zoom: 14,
      seq: (prev?.seq ?? 0) + 1,
    }));
  }, []);

  const handleSelectStop = useCallback(
    (stopId: string) => {
      setSelectedStopId(stopId);
      const stop = orderedStops.find((s) => s.id === stopId);
      if (stop) {
        setFocusTarget((prev) => ({
          center: stop.location,
          seq: (prev?.seq ?? 0) + 1,
        }));
      }
    },
    [orderedStops],
  );

  return (
    <div className="app-shell">
      <HeaderBar
        activeGeofenceCount={allGeofences.length}
        isInsideGeofence={isInsideGeofence}
        matchedZoneName={matchedZone?.name ?? null}
        routeSummary={routeSummary}
      />

      <div className="workspace-grid">
        <OperationsSidebar
          presets={WORKER_PRESETS}
          selectedPresetId={selectedPresetId}
          onSelectPreset={handleSelectPreset}
          workerPosition={workerPosition}
          isInsideGeofence={isInsideGeofence}
          matchedZone={matchedZone}
          workerAddress={workerAddress}
          isGeocoding={isGeocoding}
          geocodeError={geocodeError}
          clockInRecord={clockInRecord}
          onClockIn={handleClockIn}
          geofences={allGeofences}
          drawnCount={drawnZones.length}
          drawMode={drawMode}
          onChangeDrawMode={setDrawMode}
          onClearDrawn={handleClearDrawn}
          onFocusZone={handleFocusZone}
          searchQuery={searchQuery}
          onSearchQueryChange={setSearchQuery}
          onSearchSites={(query) => {
            void searchSites(query);
          }}
          onOptimizeRoute={() => {
            void optimizeFromOrigin(workerPosition);
          }}
          isSearching={isSearching}
          isRouting={isRouting}
          routerError={routerError}
          orderedStops={orderedStops}
          routeSummary={routeSummary}
          selectedStopId={selectedStopId}
          onSelectStop={handleSelectStop}
        />

        <AuditMapCanvas
          hasApiKey={hasApiKey}
          preseededZones={PRESEEDED_GEOFENCES}
          matchedZone={matchedZone}
          workerPosition={workerPosition}
          workerAddress={workerAddress}
          isInsideGeofence={isInsideGeofence}
          orderedStops={orderedStops}
          routeSummary={routeSummary}
          selectedStopId={selectedStopId}
          onSelectStop={setSelectedStopId}
          focusTarget={focusTarget}
          drawMode={drawMode}
          onChangeDrawMode={setDrawMode}
          drawnCount={drawnZones.length}
          clearTrigger={clearTrigger}
          onClearDrawn={handleClearDrawn}
          onDrawnZonesSync={setDrawnZones}
        />
      </div>
    </div>
  );
}

export function App() {
  const rawApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim() ?? '';
  const hasApiKey =
    rawApiKey.length > 0 && rawApiKey !== 'your_google_maps_api_key_here';

  if (!hasApiKey) {
    return <AuditWorkspace hasApiKey={false} />;
  }

  return (
    <APIProvider
      apiKey={rawApiKey}
      libraries={['maps', 'marker', 'places', 'routes', 'geocoding', 'geometry']}
      language="en"
      region="US"
    >
      <AuditWorkspace hasApiKey={true} />
    </APIProvider>
  );
}

export default App;
