'use client';

import { MapsLibraryLoader } from '@googlemaps/react';
import { Layers, Map as MapIcon, RotateCcw, Sun, Thermometer } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { EnvironmentalMap } from '@/components/EnvironmentalMap';
import {
  EnvironmentalSidebar,
  type SectionState,
} from '@/components/EnvironmentalSidebar';
import { MapsErrorBoundary } from '@/components/MapsErrorBoundary';
import { PlaceSearchBox } from '@/components/PlaceSearchBox';
import {
  MAPS_LIBRARIES,
  PHOENIX_SEED_CENTER,
  PHOENIX_SEED_QUERY,
} from '@/lib/constants/maps';
import type {
  AirQualityCurrentResponse,
  PlacesSearchTextResponse,
  PollenForecastResponse,
  SelectedLocation,
  SolarBuildingInsightsResponse,
  SolarNonCoverageResponse,
  UnitsSystem,
  WeatherCurrentResponse,
  WeatherForecastResponse,
} from '@/lib/types/environmental';

interface EnvironmentalDashboardProps {
  hasApiKey: boolean;
  hasMapsJsKey: boolean;
}

const DEFAULT_FALLBACK_LOCATION: SelectedLocation = {
  name: 'Phoenix City Hall',
  formattedAddress: 'Phoenix, AZ (33.4484, -112.0740)',
  lat: PHOENIX_SEED_CENTER.lat,
  lng: PHOENIX_SEED_CENTER.lng,
  source: 'seed',
};

export function EnvironmentalDashboard({
  hasApiKey,
  hasMapsJsKey,
}: EnvironmentalDashboardProps) {
  const [selectedLocation, setSelectedLocation] = useState<SelectedLocation>(
    DEFAULT_FALLBACK_LOCATION,
  );
  const [unitsSystem, setUnitsSystem] = useState<UnitsSystem>('IMPERIAL');
  const [mapType, setMapType] = useState<'roadmap' | 'hybrid'>('roadmap');
  const [showAqiLayer, setShowAqiLayer] = useState<boolean>(false);

  const [weatherCurrent, setWeatherCurrent] = useState<
    SectionState<WeatherCurrentResponse>
  >({
    data: null,
    loading: hasApiKey,
    error: null,
  });
  const [weatherForecast, setWeatherForecast] = useState<
    SectionState<WeatherForecastResponse>
  >({
    data: null,
    loading: hasApiKey,
    error: null,
  });
  const [airQuality, setAirQuality] = useState<
    SectionState<AirQualityCurrentResponse>
  >({
    data: null,
    loading: hasApiKey,
    error: null,
  });
  const [pollen, setPollen] = useState<SectionState<PollenForecastResponse>>({
    data: null,
    loading: hasApiKey,
    error: null,
  });
  const [solar, setSolar] = useState<
    SectionState<SolarBuildingInsightsResponse> & {
      nonCoverage: SolarNonCoverageResponse | null;
    }
  >({
    data: null,
    loading: hasApiKey,
    error: null,
    nonCoverage: null,
  });

  const seedResolvedRef = useRef<SelectedLocation | null>(null);
  const seedInFlightRef = useRef<Promise<SelectedLocation | null> | null>(null);

  const resolvePhoenixSeed = useCallback(async (): Promise<SelectedLocation | null> => {
    if (!hasApiKey) return null;
    if (seedResolvedRef.current) return seedResolvedRef.current;
    if (seedInFlightRef.current) return seedInFlightRef.current;

    const promise = (async () => {
      try {
        const response = await fetch('/api/places/search-text', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ textQuery: PHOENIX_SEED_QUERY }),
        });
        if (!response.ok) return null;
        const payload = (await response.json()) as PlacesSearchTextResponse;
        const place = payload.places?.[0];
        if (!place?.location) return null;

        const resolved: SelectedLocation = {
          name: place.displayName?.text || 'Phoenix City Hall',
          formattedAddress:
            place.formattedAddress || DEFAULT_FALLBACK_LOCATION.formattedAddress,
          lat: place.location.latitude,
          lng: place.location.longitude,
          placeId: place.id,
          source: 'seed',
        };
        seedResolvedRef.current = resolved;
        return resolved;
      } catch {
        return null;
      } finally {
        seedInFlightRef.current = null;
      }
    })();

    seedInFlightRef.current = promise;
    return promise;
  }, [hasApiKey]);

  // Resolve initial Phoenix City Hall coordinates via Places API (New) Text Search proxy
  useEffect(() => {
    if (!hasApiKey) return;
    let active = true;

    void resolvePhoenixSeed().then((resolved) => {
      if (active && resolved) {
        setSelectedLocation(resolved);
      }
    });

    return () => {
      active = false;
    };
  }, [hasApiKey, resolvePhoenixSeed]);

  const { lat, lng } = selectedLocation;

  // Fetch Weather current & 5-day forecast (responds to coordinates + unitsSystem)
  useEffect(() => {
    if (!hasApiKey) return;
    const controller = new AbortController();

    setWeatherCurrent((prev) => ({ ...prev, loading: true, error: null }));
    setWeatherForecast((prev) => ({ ...prev, loading: true, error: null }));

    const query = `lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}&unitsSystem=${unitsSystem}`;

    void (async () => {
      try {
        const res = await fetch(`/api/weather/current?${query}`, {
          signal: controller.signal,
        });
        const body = (await res.json()) as WeatherCurrentResponse & {
          message?: string;
          error?: { message?: string } | string;
        };
        if (!res.ok) {
          const msg =
            (typeof body.error === 'object' ? body.error?.message : undefined) ||
            body.message ||
            `Weather API error (${res.status})`;
          setWeatherCurrent({ data: null, loading: false, error: msg });
          return;
        }
        setWeatherCurrent({ data: body, loading: false, error: null });
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setWeatherCurrent({
          data: null,
          loading: false,
          error: 'Unable to reach Weather current conditions service.',
        });
      }
    })();

    void (async () => {
      try {
        const res = await fetch(`/api/weather/forecast?${query}&days=5`, {
          signal: controller.signal,
        });
        const body = (await res.json()) as WeatherForecastResponse & {
          message?: string;
          error?: { message?: string } | string;
        };
        if (!res.ok) {
          const msg =
            (typeof body.error === 'object' ? body.error?.message : undefined) ||
            body.message ||
            `Weather Forecast API error (${res.status})`;
          setWeatherForecast({ data: null, loading: false, error: msg });
          return;
        }
        setWeatherForecast({ data: body, loading: false, error: null });
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setWeatherForecast({
          data: null,
          loading: false,
          error: 'Unable to reach Weather forecast service.',
        });
      }
    })();

    return () => controller.abort();
  }, [hasApiKey, lat, lng, unitsSystem]);

  // Fetch Air Quality, Pollen, and Solar (responds to coordinates)
  useEffect(() => {
    if (!hasApiKey) return;
    const controller = new AbortController();

    setAirQuality((prev) => ({ ...prev, loading: true, error: null }));
    setPollen((prev) => ({ ...prev, loading: true, error: null }));
    setSolar((prev) => ({
      ...prev,
      loading: true,
      error: null,
      nonCoverage: null,
    }));

    const coordQuery = `lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`;

    void (async () => {
      try {
        const res = await fetch('/api/air-quality/current', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lat, lng }),
          signal: controller.signal,
        });
        const body = (await res.json()) as AirQualityCurrentResponse & {
          message?: string;
          error?: { message?: string } | string;
        };
        if (!res.ok) {
          const msg =
            (typeof body.error === 'object' ? body.error?.message : undefined) ||
            body.message ||
            `Air Quality API error (${res.status})`;
          setAirQuality({ data: null, loading: false, error: msg });
          return;
        }
        setAirQuality({ data: body, loading: false, error: null });
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setAirQuality({
          data: null,
          loading: false,
          error: 'Unable to reach Air Quality service.',
        });
      }
    })();

    void (async () => {
      try {
        const res = await fetch(`/api/pollen/forecast?${coordQuery}&days=5`, {
          signal: controller.signal,
        });
        const body = (await res.json()) as PollenForecastResponse & {
          message?: string;
          error?: { message?: string } | string;
        };
        if (!res.ok) {
          const msg =
            (typeof body.error === 'object' ? body.error?.message : undefined) ||
            body.message ||
            `Pollen API error (${res.status})`;
          setPollen({ data: null, loading: false, error: msg });
          return;
        }
        setPollen({ data: body, loading: false, error: null });
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setPollen({
          data: null,
          loading: false,
          error: 'Unable to reach Pollen service.',
        });
      }
    })();

    void (async () => {
      try {
        const res = await fetch(`/api/solar/building-insights?${coordQuery}`, {
          signal: controller.signal,
        });
        const body = (await res.json()) as SolarBuildingInsightsResponse &
          Partial<SolarNonCoverageResponse> & {
            message?: string;
            error?: { message?: string } | string;
          };
        if (res.status === 404 || body.coverage === false) {
          setSolar({
            data: null,
            loading: false,
            error: null,
            nonCoverage: {
              coverage: false,
              reason: body.reason || 'NOT_FOUND',
              message:
                body.message ||
                'No rooftop solar building insights found within 50m of these coordinates.',
            },
          });
          return;
        }
        if (!res.ok) {
          const msg =
            (typeof body.error === 'object' ? body.error?.message : undefined) ||
            body.message ||
            `Solar API error (${res.status})`;
          setSolar({
            data: null,
            loading: false,
            error: msg,
            nonCoverage: null,
          });
          return;
        }
        setSolar({
          data: body,
          loading: false,
          error: null,
          nonCoverage: null,
        });
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setSolar({
          data: null,
          loading: false,
          error: 'Unable to reach Solar Building Insights service.',
          nonCoverage: null,
        });
      }
    })();

    return () => controller.abort();
  }, [hasApiKey, lat, lng]);

  const handleResetPhoenix = useCallback(async () => {
    const resolved = await resolvePhoenixSeed();
    if (resolved) {
      setSelectedLocation({ ...resolved, source: 'reset' });
    } else {
      setSelectedLocation({ ...DEFAULT_FALLBACK_LOCATION, source: 'reset' });
    }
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

  return (
    <div className="app-shell">
      <header className="top-header">
        <div className="brand-group">
          <div className="brand-mark" aria-hidden="true">
            <Sun size={18} />
          </div>
          <div className="brand-text">
            <span className="brand-title">Hyperlocal Env & Solar</span>
            <span className="brand-subtitle">
              Weather · Air Quality · Pollen · Rooftop Solar
            </span>
          </div>
        </div>

        <div
          className="autocomplete-slot"
          data-testid="places-autocomplete-container"
        >
          {hasMapsJsKey ? (
            <MapsErrorBoundary variant="inline">
              <MapsLibraryLoader
                libraries={MAPS_LIBRARIES}
                fallback={
                  <input
                    type="text"
                    className="autocomplete-placeholder"
                    readOnly
                    value="Loading Places search…"
                    aria-label="Loading Places search"
                  />
                }
              >
                <PlaceSearchBox onSelectLocation={setSelectedLocation} />
              </MapsLibraryLoader>
            </MapsErrorBoundary>
          ) : (
            <input
              type="text"
              className="autocomplete-placeholder"
              readOnly
              value="Configure NEXT_PUBLIC_GOOGLE_MAPS_API_KEY to enable search"
              aria-label="Places search disabled without API key"
            />
          )}
        </div>

        <div className="header-controls">
          <div
            className="location-badge"
            data-testid="active-location-badge"
            title={`${selectedLocation.name} (${selectedLocation.lat.toFixed(4)}, ${selectedLocation.lng.toFixed(4)})`}
          >
            <span>{selectedLocation.name}</span>
            <span className="location-badge-coords">
              {selectedLocation.lat.toFixed(3)}, {selectedLocation.lng.toFixed(3)}
            </span>
          </div>

          <button
            type="button"
            className="header-btn"
            data-testid="reset-phoenix-btn"
            onClick={handleResetPhoenix}
            title="Reset to Phoenix City Hall"
          >
            <RotateCcw size={14} />
            <span>Phoenix</span>
          </button>

          <button
            type="button"
            className="header-btn"
            data-testid="units-toggle-btn"
            onClick={handleToggleUnits}
            title="Toggle Imperial vs Metric units"
          >
            <Thermometer size={14} />
            <span>{unitsSystem === 'IMPERIAL' ? '°F / Imp' : '°C / Met'}</span>
          </button>

          <button
            type="button"
            className={`header-btn ${showAqiLayer ? 'is-active' : ''}`}
            data-testid="aqi-layer-toggle"
            onClick={handleToggleAqiLayer}
            aria-pressed={showAqiLayer}
            title="Toggle US AQI heatmap tile overlay"
          >
            <Layers size={14} />
            <span>AQI Layer</span>
          </button>

          <button
            type="button"
            className={`header-btn ${mapType === 'hybrid' ? 'is-solar-active' : ''}`}
            data-testid="map-type-toggle"
            onClick={handleToggleMapType}
            aria-pressed={mapType === 'hybrid'}
            title="Switch between Roadmap and Satellite Hybrid view"
          >
            <MapIcon size={14} />
            <span>{mapType === 'hybrid' ? 'Satellite' : 'Roadmap'}</span>
          </button>
        </div>
      </header>

      <main className="workspace-split">
        <EnvironmentalSidebar
          hasApiKey={hasApiKey}
          selectedLocation={selectedLocation}
          unitsSystem={unitsSystem}
          weatherCurrent={weatherCurrent}
          weatherForecast={weatherForecast}
          airQuality={airQuality}
          pollen={pollen}
          solar={solar}
        />

        <section
          className="map-pane"
          data-testid="map-container"
          aria-label="Interactive environmental map"
        >
          {hasMapsJsKey ? (
            <MapsErrorBoundary variant="map">
              <MapsLibraryLoader
                libraries={MAPS_LIBRARIES}
                fallback={
                  <div className="map-fallback">
                    Loading interactive Google Map…
                  </div>
                }
              >
                <EnvironmentalMap
                  selectedLocation={selectedLocation}
                  mapType={mapType}
                  showAqiLayer={showAqiLayer}
                  solarData={solar.data}
                  onSelectLocation={setSelectedLocation}
                />
              </MapsLibraryLoader>
            </MapsErrorBoundary>
          ) : (
            <div className="map-fallback">
              <p style={{ margin: '0 0 8px', fontWeight: 700, fontSize: '1rem' }}>
                Google Maps API Key Not Configured
              </p>
              <p style={{ margin: 0, maxWidth: 420, fontSize: '0.85rem' }}>
                Set <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> in{' '}
                <code>.env.local</code> and restart the server to render the 2D
                map and live environmental telemetry.
              </p>
            </div>
          )}

          {(showAqiLayer || solar.data?.boundingBox) && (
            <div className="map-overlay-legend">
              {showAqiLayer && (
                <div className="legend-row">
                  <span>US AQI</span>
                  <span className="aqi-gradient-bar" aria-hidden="true" />
                  <span>Good → Hazardous</span>
                </div>
              )}
              {solar.data?.boundingBox && (
                <div className="legend-row">
                  <span className="solar-swatch" aria-hidden="true" />
                  <span>Inspected Rooftop Footprint</span>
                </div>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
