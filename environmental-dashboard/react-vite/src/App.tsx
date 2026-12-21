import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MapsLibraryLoader, MapsSetup } from '@googlemaps/react';
import { Layers, Map as MapIcon, RotateCcw, Satellite, Thermometer } from 'lucide-react';
import { EnvironmentalMap } from './components/EnvironmentalMap';
import { EnvironmentalSidebar } from './components/EnvironmentalSidebar';
import { MapsErrorBoundary } from './components/MapsErrorBoundary';
import { PlaceSearchBox } from './components/PlaceSearchBox';
import {
  INITIAL_CENTER,
  MAPS_LIBRARIES,
  MAPS_OPTIONS,
  PHOENIX_SEED_QUERY,
} from './constants/maps';
import {
  fetchCurrentAirQuality,
  fetchCurrentWeather,
  fetchDailyWeatherForecast,
  fetchPollenForecast,
  fetchSolarBuildingInsights,
  searchSeedPlace,
} from './services/environmentalApi';
import type {
  AirQualityCurrentResponse,
  DomainState,
  LocationSelection,
  MapTypeMode,
  PollenForecastResponse,
  SolarBuildingInsightsResponse,
  UnitsSystem,
  WeatherCurrentResponse,
  WeatherForecastResponse,
} from './types/environmental';

function createInitialState<T>(): DomainState<T> {
  return { loading: true, data: null, error: null };
}

export function App() {
  const [location, setLocation] = useState<LocationSelection>({
    lat: INITIAL_CENTER.lat,
    lng: INITIAL_CENTER.lng,
    name: 'Downtown Phoenix',
    address: `${INITIAL_CENTER.lat.toFixed(5)}, ${INITIAL_CENTER.lng.toFixed(5)}`,
    source: 'seed',
  });
  const [seedReady, setSeedReady] = useState(false);
  const [unitsSystem, setUnitsSystem] = useState<UnitsSystem>('IMPERIAL');
  const [showAqiLayer, setShowAqiLayer] = useState(false);
  const [mapType, setMapType] = useState<MapTypeMode>('roadmap');

  const [weatherCurrent, setWeatherCurrent] = useState<DomainState<WeatherCurrentResponse>>(
    () => createInitialState(),
  );
  const [weatherForecast, setWeatherForecast] = useState<DomainState<WeatherForecastResponse>>(
    () => createInitialState(),
  );
  const [airQuality, setAirQuality] = useState<DomainState<AirQualityCurrentResponse>>(() =>
    createInitialState(),
  );
  const [pollen, setPollen] = useState<DomainState<PollenForecastResponse>>(() =>
    createInitialState(),
  );
  const [solar, setSolar] = useState<DomainState<SolarBuildingInsightsResponse>>(() =>
    createInitialState(),
  );

  const seedAbortRef = useRef<AbortController | null>(null);

  const resolvePhoenixSeed = useCallback(async () => {
    seedAbortRef.current?.abort();
    const controller = new AbortController();
    seedAbortRef.current = controller;

    try {
      const result = await searchSeedPlace(PHOENIX_SEED_QUERY, controller.signal);
      const first = result.places?.[0];
      if (first?.location) {
        setLocation({
          lat: first.location.latitude,
          lng: first.location.longitude,
          name: first.displayName?.text ?? 'Phoenix City Hall',
          address:
            first.formattedAddress ??
            `${first.location.latitude.toFixed(5)}, ${first.location.longitude.toFixed(5)}`,
          source: 'seed',
        });
      } else {
        setLocation({
          lat: INITIAL_CENTER.lat,
          lng: INITIAL_CENTER.lng,
          name: 'Phoenix Seed Coordinates',
          address: `${INITIAL_CENTER.lat.toFixed(5)}, ${INITIAL_CENTER.lng.toFixed(5)}`,
          source: 'seed',
        });
      }
    } catch (err) {
      if (controller.signal.aborted) return;
      setLocation({
        lat: INITIAL_CENTER.lat,
        lng: INITIAL_CENTER.lng,
        name: 'Phoenix Seed Coordinates',
        address: `${INITIAL_CENTER.lat.toFixed(5)}, ${INITIAL_CENTER.lng.toFixed(5)}`,
        source: 'seed',
      });
    } finally {
      if (!controller.signal.aborted) {
        setSeedReady(true);
      }
    }
  }, []);

  useEffect(() => {
    void resolvePhoenixSeed();
    return () => {
      seedAbortRef.current?.abort();
    };
  }, [resolvePhoenixSeed]);

  // Fetch Weather (current + 5-day forecast) whenever coordinates or unitsSystem change
  useEffect(() => {
    if (!seedReady) return;
    const controller = new AbortController();
    const { lat, lng } = location;

    setWeatherCurrent((prev) => ({ ...prev, loading: true, error: null }));
    setWeatherForecast((prev) => ({ ...prev, loading: true, error: null }));

    void (async () => {
      const [currentRes, forecastRes] = await Promise.allSettled([
        fetchCurrentWeather(lat, lng, unitsSystem, controller.signal),
        fetchDailyWeatherForecast(lat, lng, unitsSystem, 5, controller.signal),
      ]);
      if (controller.signal.aborted) return;

      if (currentRes.status === 'fulfilled') {
        setWeatherCurrent({ loading: false, data: currentRes.value, error: null });
      } else {
        setWeatherCurrent({
          loading: false,
          data: null,
          error:
            currentRes.reason instanceof Error
              ? currentRes.reason.message
              : 'Failed to load current weather',
        });
      }

      if (forecastRes.status === 'fulfilled') {
        setWeatherForecast({ loading: false, data: forecastRes.value, error: null });
      } else {
        setWeatherForecast({
          loading: false,
          data: null,
          error:
            forecastRes.reason instanceof Error
              ? forecastRes.reason.message
              : 'Failed to load weather forecast',
        });
      }
    })();

    return () => {
      controller.abort();
    };
  }, [seedReady, location.lat, location.lng, unitsSystem]);

  // Fetch Air Quality, Pollen, and Solar whenever coordinates change
  useEffect(() => {
    if (!seedReady) return;
    const controller = new AbortController();
    const { lat, lng } = location;

    setAirQuality((prev) => ({ ...prev, loading: true, error: null }));
    setPollen((prev) => ({ ...prev, loading: true, error: null }));
    setSolar((prev) => ({ ...prev, loading: true, error: null }));

    void (async () => {
      const [aqRes, pollenRes, solarRes] = await Promise.allSettled([
        fetchCurrentAirQuality(lat, lng, controller.signal),
        fetchPollenForecast(lat, lng, 3, controller.signal),
        fetchSolarBuildingInsights(lat, lng, controller.signal),
      ]);
      if (controller.signal.aborted) return;

      if (aqRes.status === 'fulfilled') {
        setAirQuality({ loading: false, data: aqRes.value, error: null });
      } else {
        setAirQuality({
          loading: false,
          data: null,
          error:
            aqRes.reason instanceof Error ? aqRes.reason.message : 'Failed to load AQI',
        });
      }

      if (pollenRes.status === 'fulfilled') {
        setPollen({ loading: false, data: pollenRes.value, error: null });
      } else {
        setPollen({
          loading: false,
          data: null,
          error:
            pollenRes.reason instanceof Error
              ? pollenRes.reason.message
              : 'Failed to load pollen',
        });
      }

      if (solarRes.status === 'fulfilled') {
        setSolar({ loading: false, data: solarRes.value, error: null });
      } else {
        setSolar({
          loading: false,
          data: null,
          error:
            solarRes.reason instanceof Error
              ? solarRes.reason.message
              : 'Failed to load solar insights',
        });
      }
    })();

    return () => {
      controller.abort();
    };
  }, [seedReady, location.lat, location.lng]);

  const handleSelectLocation = useCallback((next: LocationSelection) => {
    setSeedReady(true);
    setLocation(next);
  }, []);

  const handleAddressResolved = useCallback(
    (lat: number, lng: number, name: string, address: string) => {
      setLocation((prev) => {
        if (Math.abs(prev.lat - lat) > 0.0001 || Math.abs(prev.lng - lng) > 0.0001) {
          return prev;
        }
        return { ...prev, name, address };
      });
    },
    [],
  );

  const handleResetPhoenix = useCallback(() => {
    void resolvePhoenixSeed();
  }, [resolvePhoenixSeed]);

  const handleToggleUnits = useCallback(() => {
    setUnitsSystem((prev) => (prev === 'IMPERIAL' ? 'METRIC' : 'IMPERIAL'));
  }, []);

  const handleToggleAqiLayer = useCallback(() => {
    setShowAqiLayer((prev) => !prev);
  }, []);

  const handleToggleMapType = useCallback(() => {
    setMapType((prev) => (prev === 'roadmap' ? 'hybrid' : 'roadmap'));
  }, []);

  const primaryAqiValue = useMemo(() => {
    const idx =
      airQuality.data?.indexes?.find((i) => i.code === 'usa_epa') ??
      airQuality.data?.indexes?.[0];
    return typeof idx?.aqi === 'number' ? idx.aqi : null;
  }, [airQuality.data]);

  const solarBoundingBox = useMemo(() => {
    if (!solar.data?.covered) return null;
    return solar.data.boundingBox ?? null;
  }, [solar.data]);

  return (
    <>
      <MapsSetup options={MAPS_OPTIONS} />
      <div className="app-shell">
        <header className="top-header">
          <div className="brand-block">
            <div className="brand-mark" aria-hidden="true">
              EP
            </div>
            <div className="brand-text">
              <h1 className="brand-title">EcoPulse</h1>
              <span className="brand-subtitle">Environmental &amp; Solar Intelligence</span>
            </div>
          </div>

          <div className="header-search">
            <MapsErrorBoundary variant="search">
              <MapsLibraryLoader
                libraries={MAPS_LIBRARIES}
                fallback={
                  <div
                    data-testid="places-autocomplete-container"
                    className="places-autocomplete-container search-skeleton"
                  >
                    Loading Places search...
                  </div>
                }
              >
                <PlaceSearchBox onSelectLocation={handleSelectLocation} />
              </MapsLibraryLoader>
            </MapsErrorBoundary>
          </div>

          <div className="header-controls">
            <div
              data-testid="active-location-badge"
              className="active-location-badge"
              title={`${location.name} (${location.lat.toFixed(5)}, ${location.lng.toFixed(5)})`}
            >
              <span className="badge-dot" />
              <span className="badge-name">{location.name}</span>
              <span className="badge-coords">
                {location.lat.toFixed(4)}, {location.lng.toFixed(4)}
              </span>
            </div>

            <button
              type="button"
              data-testid="reset-phoenix-btn"
              className="btn btn-secondary"
              onClick={handleResetPhoenix}
              title="Reset to Phoenix City Hall"
            >
              <RotateCcw size={14} />
              <span>Phoenix</span>
            </button>

            <button
              type="button"
              data-testid="units-toggle-btn"
              className="btn btn-secondary"
              onClick={handleToggleUnits}
              aria-pressed={unitsSystem === 'METRIC'}
              title="Toggle Imperial / Metric units"
            >
              <Thermometer size={14} />
              <span>{unitsSystem === 'IMPERIAL' ? '°F / mph' : '°C / km/h'}</span>
            </button>

            <button
              type="button"
              data-testid="aqi-layer-toggle"
              className={`btn ${showAqiLayer ? 'btn-active' : 'btn-secondary'}`}
              onClick={handleToggleAqiLayer}
              aria-pressed={showAqiLayer}
              title="Toggle US AQI heatmap tile overlay"
            >
              <Layers size={14} />
              <span>AQI Layer</span>
            </button>

            <button
              type="button"
              data-testid="map-type-toggle"
              className={`btn ${mapType === 'hybrid' ? 'btn-active' : 'btn-secondary'}`}
              onClick={handleToggleMapType}
              aria-pressed={mapType === 'hybrid'}
              title="Switch between Roadmap and Satellite Hybrid view"
            >
              {mapType === 'hybrid' ? <MapIcon size={14} /> : <Satellite size={14} />}
              <span>{mapType === 'hybrid' ? 'Roadmap' : 'Satellite'}</span>
            </button>
          </div>
        </header>

        <main className="workspace">
          <EnvironmentalSidebar
            location={location}
            unitsSystem={unitsSystem}
            weatherCurrent={weatherCurrent}
            weatherForecast={weatherForecast}
            airQuality={airQuality}
            pollen={pollen}
            solar={solar}
          />

          <section className="map-pane" aria-label="Interactive Environmental Map">
            <MapsErrorBoundary variant="map">
              <MapsLibraryLoader
                libraries={MAPS_LIBRARIES}
                fallback={
                  <div data-testid="map-container" className="map-container map-skeleton">
                    Loading Google Maps Platform 2D Vector Map...
                  </div>
                }
              >
                <EnvironmentalMap
                  location={location}
                  mapType={mapType}
                  showAqiLayer={showAqiLayer}
                  solarBoundingBox={solarBoundingBox}
                  aqiValue={primaryAqiValue}
                  onSelectLocation={handleSelectLocation}
                  onAddressResolved={handleAddressResolved}
                />
              </MapsLibraryLoader>
            </MapsErrorBoundary>
          </section>
        </main>
      </div>
    </>
  );
}

export default App;
