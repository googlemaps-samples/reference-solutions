'use client';

import {
  CloudSun,
  Flower2,
  MapPin,
  Sun,
  Wind,
} from 'lucide-react';
import type {
  AirQualityCurrentResponse,
  AirQualityIndexItem,
  PollenForecastResponse,
  SelectedLocation,
  SolarBuildingInsightsResponse,
  SolarNonCoverageResponse,
  UnitsSystem,
  WeatherCurrentResponse,
  WeatherForecastResponse,
} from '@/lib/types/environmental';

export interface SectionState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

interface EnvironmentalSidebarProps {
  hasApiKey: boolean;
  selectedLocation: SelectedLocation;
  unitsSystem: UnitsSystem;
  weatherCurrent: SectionState<WeatherCurrentResponse>;
  weatherForecast: SectionState<WeatherForecastResponse>;
  airQuality: SectionState<AirQualityCurrentResponse>;
  pollen: SectionState<PollenForecastResponse>;
  solar: SectionState<SolarBuildingInsightsResponse> & {
    nonCoverage: SolarNonCoverageResponse | null;
  };
}

function formatTemp(
  degrees: number | undefined,
  unit: 'CELSIUS' | 'FAHRENHEIT' | undefined,
  unitsSystem: UnitsSystem,
): string {
  if (typeof degrees !== 'number') return '—';
  const suffix = unit
    ? unit === 'CELSIUS'
      ? '°C'
      : '°F'
    : unitsSystem === 'METRIC'
      ? '°C'
      : '°F';
  return `${Math.round(degrees)}${suffix}`;
}

function formatWindSpeed(
  speed: { value?: number; unit?: string } | undefined,
  unitsSystem: UnitsSystem,
): string {
  if (typeof speed?.value !== 'number') return '—';
  const unitLabel =
    speed.unit === 'KILOMETERS_PER_HOUR'
      ? 'km/h'
      : speed.unit === 'MILES_PER_HOUR'
        ? 'mph'
        : unitsSystem === 'METRIC'
          ? 'km/h'
          : 'mph';
  return `${Math.round(speed.value)} ${unitLabel}`;
}

function formatCardinal(cardinal: string | undefined): string {
  if (!cardinal) return '';
  const map: Record<string, string> = {
    NORTH: 'N',
    NORTH_NORTHEAST: 'NNE',
    NORTHEAST: 'NE',
    EAST_NORTHEAST: 'ENE',
    EAST: 'E',
    EAST_SOUTHEAST: 'ESE',
    SOUTHEAST: 'SE',
    SOUTH_SOUTHEAST: 'SSE',
    SOUTH: 'S',
    SOUTH_SOUTHWEST: 'SSW',
    SOUTHWEST: 'SW',
    WEST_SOUTHWEST: 'WSW',
    WEST: 'W',
    WEST_NORTHWEST: 'WNW',
    NORTHWEST: 'NW',
    NORTH_NORTHWEST: 'NNW',
  };
  return map[cardinal] ?? cardinal;
}

function formatDayLabel(displayDate?: {
  year?: number;
  month?: number;
  day?: number;
}): string {
  if (!displayDate?.year || !displayDate?.month || !displayDate?.day) {
    return 'Day';
  }
  const dt = new Date(
    Date.UTC(displayDate.year, displayDate.month - 1, displayDate.day),
  );
  return dt.toLocaleDateString('en-US', {
    weekday: 'short',
    timeZone: 'UTC',
  });
}

function resolveAqiBadgeColor(index?: AirQualityIndexItem): string {
  const c = index?.color;
  if (c && (c.red !== undefined || c.green !== undefined || c.blue !== undefined)) {
    const r = c.red ?? 0;
    const g = c.green ?? 0;
    const b = c.blue ?? 0;
    // API may return 0..1 floats or 0..255 ints depending on endpoint
    const scale = r <= 1 && g <= 1 && b <= 1 ? 255 : 1;
    const rr = Math.round(r * scale);
    const gg = Math.round(g * scale);
    const bb = Math.round(b * scale);
    // Ensure readable dark/saturated background for white text
    const luminance = (0.299 * rr + 0.587 * gg + 0.114 * bb) / 255;
    if (luminance < 0.65) {
      return `rgb(${rr}, ${gg}, ${bb})`;
    }
  }

  const aqi = index?.aqi ?? 0;
  if (index?.code === 'usa_epa') {
    if (aqi <= 50) return '#059669';
    if (aqi <= 100) return '#d97706';
    if (aqi <= 150) return '#ea580c';
    if (aqi <= 200) return '#dc2626';
    return '#7e22ce';
  }

  if (aqi >= 80) return '#059669';
  if (aqi >= 60) return '#0d9488';
  if (aqi >= 40) return '#d97706';
  return '#dc2626';
}

function formatPollutantUnit(unit?: string): string {
  if (unit === 'MICROGRAMS_PER_CUBIC_METER') return 'µg/m³';
  if (unit === 'PARTS_PER_BILLION') return 'ppb';
  return '';
}

function getPollenScoreColor(value?: number): string {
  if (typeof value !== 'number') return '#64748b';
  if (value <= 1) return '#059669';
  if (value <= 2) return '#65a30d';
  if (value <= 3) return '#d97706';
  if (value <= 4) return '#ea580c';
  return '#dc2626';
}

export function EnvironmentalSidebar({
  hasApiKey,
  selectedLocation,
  unitsSystem,
  weatherCurrent,
  weatherForecast,
  airQuality,
  pollen,
  solar,
}: EnvironmentalSidebarProps) {
  const currentWeather = weatherCurrent.data;
  const forecastDays = weatherForecast.data?.forecastDays?.slice(0, 5) ?? [];

  const aqiIndexes = airQuality.data?.indexes ?? [];
  const primaryAqi =
    aqiIndexes.find((item) => item.code === 'usa_epa') ?? aqiIndexes[0];
  const secondaryAqi = aqiIndexes.find((item) => item.code !== primaryAqi?.code);
  const pollutants = airQuality.data?.pollutants?.slice(0, 6) ?? [];
  const healthRecs = airQuality.data?.healthRecommendations;

  const todayPollen = pollen.data?.dailyInfo?.[0];
  const pollenTypes = todayPollen?.pollenTypeInfo ?? [];
  const pollenTypeMap = new Map(pollenTypes.map((p) => [p.code, p]));
  const orderedPollenTypes = ['TREE', 'GRASS', 'WEED'].map(
    (code) =>
      pollenTypeMap.get(code) ?? {
        code,
        displayName: code.charAt(0) + code.slice(1).toLowerCase(),
        inSeason: false,
      },
  );
  const activePlants =
    todayPollen?.plantInfo
      ?.filter((p) => p.inSeason || typeof p.indexInfo?.value === 'number')
      .slice(0, 5) ?? [];
  const pollenAdvice =
    pollenTypes.find((t) => t.healthRecommendations?.length)
      ?.healthRecommendations?.[0] ?? null;

  const solarPotential = solar.data?.solarPotential;
  const maxConfig = solarPotential?.solarPanelConfigs?.reduce(
    (best, curr) =>
      (curr.panelsCount ?? 0) > (best.panelsCount ?? 0) ? curr : best,
    solarPotential.solarPanelConfigs[0] ?? {},
  );
  const peakArrayKw =
    solarPotential?.maxArrayPanelsCount && solarPotential?.panelCapacityWatts
      ? (solarPotential.maxArrayPanelsCount * solarPotential.panelCapacityWatts) /
        1000
      : null;
  const roofAreaSqMeters = solarPotential?.wholeRoofStats?.areaMeters2;
  const formattedRoofArea =
    typeof roofAreaSqMeters === 'number'
      ? unitsSystem === 'IMPERIAL'
        ? `${Math.round(roofAreaSqMeters * 10.7639).toLocaleString()} sq ft`
        : `${Math.round(roofAreaSqMeters).toLocaleString()} m²`
      : '—';

  return (
    <aside
      className="env-sidebar"
      data-testid="environmental-sidebar"
      aria-label="Environmental intelligence panel"
    >
      {!hasApiKey && (
        <div className="setup-banner" role="status">
          <strong>API Key Required for Live Data</strong>
          Add <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> to{' '}
          <code>.env.local</code> to load the interactive Google Map and live
          Weather, Air Quality, Pollen, and Solar API telemetry. Get a free{' '}
          <a
            href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
            target="_blank"
            rel="noreferrer"
          >
            Maps Demo Key
          </a>
          .
        </div>
      )}

      {/* Selected Location Summary */}
      <section className="env-card" data-testid="selected-location-card">
        <div className="card-header">
          <div className="card-title-group">
            <span className="card-icon location" aria-hidden="true">
              <MapPin size={15} />
            </span>
            <h2 className="card-title">Inspection Target</h2>
          </div>
          <span className="card-meta-pill">
            {selectedLocation.source === 'map-click'
              ? 'Building / Map Click'
              : selectedLocation.source === 'autocomplete'
                ? 'Places Search'
                : 'Phoenix Preset'}
          </span>
        </div>

        <p className="location-name">{selectedLocation.name}</p>
        <p className="location-address">{selectedLocation.formattedAddress}</p>
        <div className="location-coords-row">
          <span>Coordinates</span>
          <span>
            {selectedLocation.lat.toFixed(5)}, {selectedLocation.lng.toFixed(5)}
          </span>
        </div>
        <p className="location-hint">
          Search any address above or click directly on a building on the map to
          inspect hyperlocal conditions and rooftop solar potential.
        </p>
      </section>

      {/* Weather Card */}
      <section className="env-card" data-testid="weather-card">
        <div className="card-header">
          <div className="card-title-group">
            <span className="card-icon weather" aria-hidden="true">
              <CloudSun size={15} />
            </span>
            <h2 className="card-title">Weather & 5-Day Forecast</h2>
          </div>
          <span className="card-meta-pill">
            {unitsSystem === 'IMPERIAL' ? '°F / mph' : '°C / km/h'}
          </span>
        </div>

        {weatherCurrent.loading ? (
          <div className="loading-note">Loading live weather conditions…</div>
        ) : weatherCurrent.error ? (
          <div className="error-banner">{weatherCurrent.error}</div>
        ) : currentWeather ? (
          <>
            <div className="weather-hero">
              <div className="weather-temp-block">
                {currentWeather.weatherCondition?.iconBaseUri && (
                  <img
                    src={`${currentWeather.weatherCondition.iconBaseUri}.svg`}
                    alt={
                      currentWeather.weatherCondition.description?.text ||
                      'Weather condition'
                    }
                    width={42}
                    height={42}
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                )}
                <div>
                  <div className="weather-temp-value">
                    {formatTemp(
                      currentWeather.temperature?.degrees,
                      currentWeather.temperature?.unit,
                      unitsSystem,
                    )}
                  </div>
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="weather-condition-text">
                  {currentWeather.weatherCondition?.description?.text ??
                    'Current Conditions'}
                </div>
                <div className="weather-feels-like">
                  Feels like{' '}
                  {formatTemp(
                    currentWeather.feelsLikeTemperature?.degrees,
                    currentWeather.feelsLikeTemperature?.unit,
                    unitsSystem,
                  )}
                </div>
              </div>
            </div>

            <div className="metrics-grid">
              <div className="metric-tile">
                <div className="metric-label">Humidity</div>
                <div className="metric-value">
                  {typeof currentWeather.relativeHumidity === 'number'
                    ? `${currentWeather.relativeHumidity}%`
                    : '—'}
                </div>
              </div>
              <div className="metric-tile">
                <div className="metric-label">UV Index</div>
                <div className="metric-value">
                  {typeof currentWeather.uvIndex === 'number'
                    ? currentWeather.uvIndex
                    : '—'}
                </div>
              </div>
              <div className="metric-tile">
                <div className="metric-label">Wind</div>
                <div className="metric-value">
                  {formatWindSpeed(currentWeather.wind?.speed, unitsSystem)}{' '}
                  {formatCardinal(currentWeather.wind?.direction?.cardinal)}
                </div>
              </div>
              <div className="metric-tile">
                <div className="metric-label">Precip Chance</div>
                <div className="metric-value">
                  {typeof currentWeather.precipitation?.probability?.percent ===
                  'number'
                    ? `${currentWeather.precipitation.probability.percent}%`
                    : '0%'}
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="loading-note">No weather telemetry available.</div>
        )}

        <div className="forecast-strip">
          <p className="section-sublabel">5-Day Outlook</p>
          {weatherForecast.loading ? (
            <div className="loading-note">Loading 5-day forecast…</div>
          ) : weatherForecast.error ? (
            <div className="error-banner">{weatherForecast.error}</div>
          ) : (
            <div className="forecast-list" data-testid="weather-forecast-list">
              {forecastDays.map((day, idx) => {
                const iconUri =
                  day.daytimeForecast?.weatherCondition?.iconBaseUri;
                const precipPct =
                  day.daytimeForecast?.precipitation?.probability?.percent;
                return (
                  <div
                    className="forecast-day-item"
                    key={`${day.displayDate?.year ?? idx}-${day.displayDate?.month ?? idx}-${day.displayDate?.day ?? idx}`}
                  >
                    <span className="forecast-day-label">
                      {idx === 0 ? 'Today' : formatDayLabel(day.displayDate)}
                    </span>
                    {iconUri && (
                      <img
                        src={`${iconUri}.svg`}
                        alt={
                          day.daytimeForecast?.weatherCondition?.description
                            ?.text ?? 'Forecast icon'
                        }
                        width={24}
                        height={24}
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    )}
                    <span className="forecast-temps">
                      {typeof day.maxTemperature?.degrees === 'number'
                        ? `${Math.round(day.maxTemperature.degrees)}°`
                        : '—'}{' '}
                      <span className="forecast-low">
                        {typeof day.minTemperature?.degrees === 'number'
                          ? `${Math.round(day.minTemperature.degrees)}°`
                          : ''}
                      </span>
                    </span>
                    <span className="forecast-precip">
                      {typeof precipPct === 'number' ? `${precipPct}%` : '0%'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Air Quality Card */}
      <section className="env-card" data-testid="air-quality-card">
        <div className="card-header">
          <div className="card-title-group">
            <span className="card-icon aqi" aria-hidden="true">
              <Wind size={15} />
            </span>
            <h2 className="card-title">Air Quality Index (AQI)</h2>
          </div>
          <span className="card-meta-pill">
            {primaryAqi?.displayName ?? 'AQI'}
          </span>
        </div>

        {airQuality.loading ? (
          <div className="loading-note">Loading air quality telemetry…</div>
        ) : airQuality.error ? (
          <div className="error-banner">{airQuality.error}</div>
        ) : primaryAqi ? (
          <>
            <div className="aqi-hero">
              <div
                className="aqi-score-badge"
                style={{ backgroundColor: resolveAqiBadgeColor(primaryAqi) }}
              >
                <span className="aqi-score-number">
                  {primaryAqi.aqiDisplay ?? primaryAqi.aqi ?? '—'}
                </span>
                <span className="aqi-score-label">
                  {primaryAqi.code === 'usa_epa' ? 'US AQI' : 'UAQI'}
                </span>
              </div>
              <div className="aqi-summary">
                <div className="aqi-category">
                  {primaryAqi.category ?? 'Air Quality Index'}
                </div>
                <div className="aqi-dominant">
                  Dominant pollutant:{' '}
                  <strong>
                    {(primaryAqi.dominantPollutant ?? 'N/A').toUpperCase()}
                  </strong>
                  {secondaryAqi
                    ? ` · ${secondaryAqi.displayName}: ${secondaryAqi.aqiDisplay ?? secondaryAqi.aqi}`
                    : ''}
                </div>
              </div>
            </div>

            {pollutants.length > 0 && (
              <div className="pollutant-chips">
                {pollutants.map((pollutant) => (
                  <div
                    className="pollutant-chip"
                    key={pollutant.code ?? pollutant.displayName}
                  >
                    <div className="pollutant-name">
                      {pollutant.displayName ?? pollutant.code}
                    </div>
                    <div className="pollutant-val">
                      {typeof pollutant.concentration?.value === 'number'
                        ? `${pollutant.concentration.value.toFixed(1)} ${formatPollutantUnit(pollutant.concentration.units)}`
                        : '—'}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {(healthRecs?.generalPopulation ||
              healthRecs?.lungDiseasePopulation) && (
              <div className="health-box">
                <strong>Health Guidance:</strong>{' '}
                {healthRecs.generalPopulation ??
                  healthRecs.lungDiseasePopulation}
              </div>
            )}
          </>
        ) : (
          <div className="loading-note">No air quality data returned.</div>
        )}
      </section>

      {/* Pollen Card */}
      <section className="env-card" data-testid="pollen-card">
        <div className="card-header">
          <div className="card-title-group">
            <span className="card-icon pollen" aria-hidden="true">
              <Flower2 size={15} />
            </span>
            <h2 className="card-title">Pollen & Allergens</h2>
          </div>
          <span className="card-meta-pill">Universal Pollen Index</span>
        </div>

        {pollen.loading ? (
          <div className="loading-note">Loading pollen forecast…</div>
        ) : pollen.error ? (
          <div className="error-banner">{pollen.error}</div>
        ) : todayPollen ? (
          <>
            <div className="pollen-grid">
              {orderedPollenTypes.map((ptype) => {
                const upi = ptype.indexInfo?.value;
                return (
                  <div className="pollen-type-box" key={ptype.code}>
                    <span className="pollen-type-name">
                      {ptype.displayName ?? ptype.code}
                    </span>
                    <div className="pollen-upi-row">
                      <span
                        className="pollen-upi-score"
                        style={{ color: getPollenScoreColor(upi) }}
                      >
                        {typeof upi === 'number' ? `${upi}/5` : '0/5'}
                      </span>
                      <span className="pollen-category">
                        {ptype.indexInfo?.category ?? 'Low'}
                      </span>
                    </div>
                    <span
                      className={`pollen-season-tag ${
                        ptype.inSeason ? 'in-season' : 'out-season'
                      }`}
                    >
                      {ptype.inSeason ? 'In Season' : 'Off Peak'}
                    </span>
                  </div>
                );
              })}
            </div>

            {activePlants.length > 0 && (
              <div className="pollen-plants-row">
                {activePlants.map((plant) => (
                  <span
                    className="plant-pill"
                    key={plant.code ?? plant.displayName}
                  >
                    {plant.displayName ?? plant.code}
                    {plant.indexInfo?.category
                      ? ` · ${plant.indexInfo.category}`
                      : ''}
                  </span>
                ))}
              </div>
            )}

            {pollenAdvice && (
              <div className="health-box">
                <strong>Allergy Guidance:</strong> {pollenAdvice}
              </div>
            )}
          </>
        ) : (
          <div className="loading-note">No pollen forecast available.</div>
        )}
      </section>

      {/* Solar Building Insights Card */}
      <section className="env-card" data-testid="solar-card">
        <div className="card-header">
          <div className="card-title-group">
            <span className="card-icon solar" aria-hidden="true">
              <Sun size={15} />
            </span>
            <h2 className="card-title">Rooftop Solar Potential</h2>
          </div>
          <span className="card-meta-pill">
            {solar.data?.imageryQuality
              ? `${solar.data.imageryQuality} Imagery`
              : 'Solar API'}
          </span>
        </div>

        {solar.loading ? (
          <div className="loading-note">
            Analyzing closest building roof geometry…
          </div>
        ) : solar.nonCoverage ? (
          <div
            className="solar-non-coverage"
            data-testid="solar-non-coverage"
          >
            <strong>Solar Coverage Unavailable Here</strong>
            {solar.nonCoverage.message}
          </div>
        ) : solar.error ? (
          <div className="error-banner">{solar.error}</div>
        ) : solarPotential ? (
          <>
            <div className="metrics-grid">
              <div className="metric-tile">
                <div className="metric-label">Max Solar Panels</div>
                <div className="metric-value">
                  {typeof solarPotential.maxArrayPanelsCount === 'number'
                    ? `${solarPotential.maxArrayPanelsCount.toLocaleString()} panels`
                    : '—'}
                </div>
              </div>
              <div className="metric-tile">
                <div className="metric-label">Peak Array Size</div>
                <div className="metric-value">
                  {peakArrayKw !== null ? `${peakArrayKw.toFixed(1)} kW` : '—'}
                </div>
              </div>
              <div className="metric-tile">
                <div className="metric-label">Annual Sunshine</div>
                <div className="metric-value">
                  {typeof solarPotential.maxSunshineHoursPerYear === 'number'
                    ? `${Math.round(solarPotential.maxSunshineHoursPerYear).toLocaleString()} hrs/yr`
                    : '—'}
                </div>
              </div>
              <div className="metric-tile">
                <div className="metric-label">Roof Area</div>
                <div className="metric-value">{formattedRoofArea}</div>
              </div>
              <div className="metric-tile">
                <div className="metric-label">Carbon Offset</div>
                <div className="metric-value">
                  {typeof solarPotential.carbonOffsetFactorKgPerMwh === 'number'
                    ? `${Math.round(solarPotential.carbonOffsetFactorKgPerMwh)} kg/MWh`
                    : '—'}
                </div>
              </div>
              <div className="metric-tile">
                <div className="metric-label">Est. Annual Yield</div>
                <div className="metric-value">
                  {typeof maxConfig?.yearlyEnergyDcKwh === 'number'
                    ? `${Math.round(maxConfig.yearlyEnergyDcKwh).toLocaleString()} kWh`
                    : '—'}
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="loading-note">
            Click a building on the map to inspect solar potential.
          </div>
        )}
      </section>
    </aside>
  );
}
