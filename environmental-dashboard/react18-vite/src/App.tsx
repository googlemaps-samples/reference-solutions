import { useCallback, useEffect, useRef, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { Layers, Map as MapIcon, RotateCcw, Satellite, Thermometer } from 'lucide-react';
import {
  EnvironmentalMap,
  PHOENIX_SEED_CENTER,
  PHOENIX_SEED_ZOOM,
} from './components/EnvironmentalMap';
import { EnvironmentalSidebar } from './components/EnvironmentalSidebar';
import { PlaceAutocompleteBox } from './components/PlaceAutocompleteBox';
import {
  fetchAirQualityCurrent,
  fetchPollenForecast,
  fetchSolarBuildingInsights,
  fetchWeatherCurrent,
  fetchWeatherForecast,
} from './services/environmentalApi';
import type {
  ActiveLocation,
  EnvironmentalSnapshot,
  MapDisplayType,
  UnitsSystem,
} from './types/environmental';
import { formatCoords } from './utils/formatters';

const INITIAL_SEED_LOCATION: ActiveLocation = {
  name: 'Phoenix City Hall',
  formattedAddress: 'Phoenix City Hall, Phoenix, AZ',
  lat: PHOENIX_SEED_CENTER.lat,
  lng: PHOENIX_SEED_CENTER.lng,
  source: 'seed',
};

const INITIAL_SNAPSHOT: EnvironmentalSnapshot = {
  weatherCurrent: { status: 'idle', data: null },
  weatherForecast: { status: 'idle', data: null },
  airQuality: { status: 'idle', data: null },
  pollen: { status: 'idle', data: null },
  solar: { status: 'idle', data: null },
};

export function App() {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() ?? '';
  const hasApiKey = Boolean(apiKey && apiKey !== 'your_google_maps_api_key_here');

  const [activeLocation, setActiveLocation] = useState<ActiveLocation>(INITIAL_SEED_LOCATION);
  const [seedLocation, setSeedLocation] = useState<ActiveLocation>(INITIAL_SEED_LOCATION);
  const [unitsSystem, setUnitsSystem] = useState<UnitsSystem>('IMPERIAL');
  const [showAqiLayer, setShowAqiLayer] = useState<boolean>(false);
  const [mapTypeId, setMapTypeId] = useState<MapDisplayType>('roadmap');
  const [snapshot, setSnapshot] = useState<EnvironmentalSnapshot>(INITIAL_SNAPSHOT);
  const [cameraRequest, setCameraRequest] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
    viewport?: google.maps.LatLngBounds | null;
    nonce: number;
  } | null>(null);

  const userInteractedRef = useRef(false);
  const nonceRef = useRef(0);

  const latNum = activeLocation.lat;
  const lngNum = activeLocation.lng;

  // Fetch Weather Current + 5-Day Forecast whenever coordinates or unitsSystem change
  useEffect(() => {
    if (!hasApiKey) return;

    const controller = new AbortController();
    setSnapshot((prev) => ({
      ...prev,
      weatherCurrent: { status: 'loading', data: prev.weatherCurrent.data },
      weatherForecast: { status: 'loading', data: prev.weatherForecast.data },
    }));

    void Promise.all([
      fetchWeatherCurrent(latNum, lngNum, unitsSystem, controller.signal),
      fetchWeatherForecast(latNum, lngNum, unitsSystem, 5, controller.signal),
    ]).then(([currentRes, forecastRes]) => {
      if (controller.signal.aborted) return;
      setSnapshot((prev) => ({
        ...prev,
        weatherCurrent: currentRes,
        weatherForecast: forecastRes,
      }));
    });

    return () => {
      controller.abort();
    };
  }, [hasApiKey, latNum, lngNum, unitsSystem]);

  // Fetch Air Quality, Pollen, and Solar insights whenever coordinates change
  useEffect(() => {
    if (!hasApiKey) return;

    const controller = new AbortController();
    setSnapshot((prev) => ({
      ...prev,
      airQuality: { status: 'loading', data: prev.airQuality.data },
      pollen: { status: 'loading', data: prev.pollen.data },
      solar: { status: 'loading', data: null },
    }));

    void Promise.all([
      fetchAirQualityCurrent(latNum, lngNum, controller.signal),
      fetchPollenForecast(latNum, lngNum, 5, controller.signal),
      fetchSolarBuildingInsights(latNum, lngNum, controller.signal),
    ]).then(([aqRes, pollenRes, solarRes]) => {
      if (controller.signal.aborted) return;
      setSnapshot((prev) => ({
        ...prev,
        airQuality: aqRes,
        pollen: pollenRes,
        solar: solarRes,
      }));
    });

    return () => {
      controller.abort();
    };
  }, [hasApiKey, latNum, lngNum]);

  const handleSeedResolved = useCallback((resolved: ActiveLocation) => {
    setSeedLocation(resolved);
    if (!userInteractedRef.current) {
      setActiveLocation(resolved);
      nonceRef.current += 1;
      setCameraRequest({
        lat: resolved.lat,
        lng: resolved.lng,
        zoom: PHOENIX_SEED_ZOOM,
        nonce: nonceRef.current,
      });
    }
  }, []);

  const handlePlaceSelected = useCallback(
    (location: ActiveLocation, viewport?: google.maps.LatLngBounds | null) => {
      userInteractedRef.current = true;
      setActiveLocation(location);
      nonceRef.current += 1;
      setCameraRequest({
        lat: location.lat,
        lng: location.lng,
        zoom: 17,
        viewport: viewport ?? null,
        nonce: nonceRef.current,
      });
    },
    [],
  );

  const handleMapClickLocation = useCallback((location: ActiveLocation) => {
    userInteractedRef.current = true;
    setActiveLocation(location);
  }, []);

  const handleResetPhoenix = useCallback(() => {
    userInteractedRef.current = false;
    setActiveLocation(seedLocation);
    nonceRef.current += 1;
    setCameraRequest({
      lat: seedLocation.lat,
      lng: seedLocation.lng,
      zoom: PHOENIX_SEED_ZOOM,
      nonce: nonceRef.current,
    });
  }, [seedLocation]);

  const toggleUnits = useCallback(() => {
    setUnitsSystem((prev) => (prev === 'IMPERIAL' ? 'METRIC' : 'IMPERIAL'));
  }, []);

  const toggleAqiLayer = useCallback(() => {
    setShowAqiLayer((prev) => !prev);
  }, []);

  const toggleMapType = useCallback(() => {
    setMapTypeId((prev) => (prev === 'roadmap' ? 'hybrid' : 'roadmap'));
  }, []);

  const content = (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand-block">
          <div className="brand-emblem" aria-hidden="true">
            E
          </div>
          <div className="brand-copy">
            <h1>EcoPulse Phoenix</h1>
            <span>Weather · AQI · Pollen · Solar</span>
          </div>
        </div>

        <div className="search-wrap">
          {hasApiKey ? (
            <PlaceAutocompleteBox onPlaceSelected={handlePlaceSelected} />
          ) : (
            <div
              data-testid="places-autocomplete-container"
              className="autocomplete-placeholder"
            >
              Places search requires VITE_GOOGLE_MAPS_API_KEY
            </div>
          )}
        </div>

        <div className="header-controls">
          <div
            className="active-location-badge"
            data-testid="active-location-badge"
            title={activeLocation.formattedAddress}
          >
            <span className="badge-name">{activeLocation.name}</span>
            <span className="badge-coords">
              {formatCoords(activeLocation.lat, activeLocation.lng)}
            </span>
          </div>

          <button
            type="button"
            className="ctrl-btn"
            data-testid="reset-phoenix-btn"
            onClick={handleResetPhoenix}
            title="Reset to Phoenix City Hall"
          >
            <RotateCcw size={15} />
            <span>Phoenix</span>
          </button>

          <button
            type="button"
            className={`ctrl-btn ${unitsSystem === 'METRIC' ? 'is-active' : ''}`}
            data-testid="units-toggle-btn"
            onClick={toggleUnits}
            aria-pressed={unitsSystem === 'METRIC'}
            title="Toggle Imperial / Metric units"
          >
            <Thermometer size={15} />
            <span>{unitsSystem === 'IMPERIAL' ? '°F / Imp' : '°C / Met'}</span>
          </button>

          <button
            type="button"
            className={`ctrl-btn ${showAqiLayer ? 'is-active' : ''}`}
            data-testid="aqi-layer-toggle"
            onClick={toggleAqiLayer}
            aria-pressed={showAqiLayer}
            title="Toggle US AQI tile overlay"
          >
            <Layers size={15} />
            <span>AQI Layer</span>
          </button>

          <button
            type="button"
            className={`ctrl-btn ${mapTypeId === 'hybrid' ? 'is-active' : ''}`}
            data-testid="map-type-toggle"
            onClick={toggleMapType}
            aria-pressed={mapTypeId === 'hybrid'}
            title="Switch between Roadmap and Hybrid satellite imagery"
          >
            {mapTypeId === 'hybrid' ? <MapIcon size={15} /> : <Satellite size={15} />}
            <span>{mapTypeId === 'hybrid' ? 'Roadmap' : 'Hybrid'}</span>
          </button>
        </div>
      </header>

      <main className="workspace">
        <EnvironmentalSidebar
          activeLocation={activeLocation}
          unitsSystem={unitsSystem}
          snapshot={snapshot}
          hasApiKey={hasApiKey}
        />

        {hasApiKey ? (
          <EnvironmentalMap
            activeLocation={activeLocation}
            mapTypeId={mapTypeId}
            showAqiLayer={showAqiLayer}
            solarData={snapshot.solar.data}
            cameraRequest={cameraRequest}
            onLocationChange={handleMapClickLocation}
            onSeedResolved={handleSeedResolved}
          />
        ) : (
          <div className="map-pane map-unconfigured" data-testid="map-container">
            <div className="unconfigured-card">
              <h2>Interactive Map Ready for API Key</h2>
              <p>
                Copy <code>.env.example</code> to <code>.env.local</code> and set{' '}
                <code>VITE_GOOGLE_MAPS_API_KEY</code> to launch the interactive Phoenix environmental
                map and building rooftop solar inspector.
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );

  if (!hasApiKey) {
    return content;
  }

  return (
    <APIProvider apiKey={apiKey} language="en" region="US">
      {content}
    </APIProvider>
  );
}

export default App;
