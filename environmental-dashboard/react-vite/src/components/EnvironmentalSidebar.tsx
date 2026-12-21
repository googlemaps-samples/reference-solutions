import { useState } from 'react';
import {
  CloudSun,
  Droplets,
  Flower2,
  Gauge,
  Leaf,
  MapPin,
  ShieldAlert,
  Sun,
  TreeDeciduous,
  Wind,
  Zap,
} from 'lucide-react';
import type {
  AirQualityCurrentResponse,
  AirQualityHealthRecommendations,
  DomainState,
  LocationSelection,
  PollenForecastResponse,
  SolarBuildingInsightsResponse,
  UnitsSystem,
  WeatherCurrentResponse,
  WeatherForecastResponse,
} from '../types/environmental';
import {
  formatCardinal,
  formatForecastDate,
  formatGoogleColor,
  formatPollutantUnit,
  formatRoofArea,
  formatTemperature,
  formatWindSpeed,
  getUpiBadgeColor,
} from '../utils/formatters';

interface EnvironmentalSidebarProps {
  location: LocationSelection;
  unitsSystem: UnitsSystem;
  weatherCurrent: DomainState<WeatherCurrentResponse>;
  weatherForecast: DomainState<WeatherForecastResponse>;
  airQuality: DomainState<AirQualityCurrentResponse>;
  pollen: DomainState<PollenForecastResponse>;
  solar: DomainState<SolarBuildingInsightsResponse>;
}

const DEMOGRAPHIC_LABELS: Array<{
  key: keyof AirQualityHealthRecommendations;
  label: string;
}> = [
  { key: 'generalPopulation', label: 'General' },
  { key: 'athletes', label: 'Athletes' },
  { key: 'children', label: 'Children' },
  { key: 'elderly', label: 'Elderly' },
  { key: 'lungDiseasePopulation', label: 'Respiratory' },
  { key: 'heartDiseasePopulation', label: 'Cardiac' },
  { key: 'pregnantWomen', label: 'Pregnant' },
];

export function EnvironmentalSidebar({
  location,
  unitsSystem,
  weatherCurrent,
  weatherForecast,
  airQuality,
  pollen,
  solar,
}: EnvironmentalSidebarProps) {
  const [selectedAudience, setSelectedAudience] =
    useState<keyof AirQualityHealthRecommendations>('generalPopulation');

  const primaryAqi =
    airQuality.data?.indexes?.find((idx) => idx.code === 'usa_epa') ??
    airQuality.data?.indexes?.[0];
  const secondaryAqi = airQuality.data?.indexes?.find(
    (idx) => idx.code !== primaryAqi?.code,
  );

  const todayPollen = pollen.data?.dailyInfo?.[0];

  return (
    <aside data-testid="environmental-sidebar" className="environmental-sidebar">
      {/* Selected Location Summary */}
      <section data-testid="selected-location-card" className="intel-card location-card">
        <div className="card-header">
          <div className="card-title-group">
            <span className="card-icon icon-location">
              <MapPin size={16} />
            </span>
            <div>
              <h2 className="card-title">{location.name}</h2>
              <p className="card-subtitle">{location.address}</p>
            </div>
          </div>
          <span className="source-pill">
            {location.source === 'seed'
              ? 'Pre-seeded'
              : location.source === 'search'
                ? 'Places Search'
                : 'Map Click'}
          </span>
        </div>
        <div className="coord-row">
          <span className="coord-chip">
            Lat {location.lat.toFixed(5)}
          </span>
          <span className="coord-chip">
            Lng {location.lng.toFixed(5)}
          </span>
          <span className="coord-hint">Click any rooftop on map to inspect</span>
        </div>
      </section>

      {/* Weather API: Current Conditions + 5-Day Forecast */}
      <section data-testid="weather-card" className="intel-card">
        <div className="card-header">
          <div className="card-title-group">
            <span className="card-icon icon-weather">
              <CloudSun size={16} />
            </span>
            <div>
              <h2 className="card-title">Hyperlocal Weather</h2>
              <p className="card-subtitle">
                {weatherCurrent.data?.timeZone?.id ?? 'Weather API'}
              </p>
            </div>
          </div>
          {weatherCurrent.data?.weatherCondition?.description?.text && (
            <span className="status-badge">
              {weatherCurrent.data.weatherCondition.description.text}
            </span>
          )}
        </div>

        {weatherCurrent.loading ? (
          <div className="card-skeleton">Loading live weather conditions...</div>
        ) : weatherCurrent.error ? (
          <div className="card-error" role="status">
            Weather API unavailable: {weatherCurrent.error}
          </div>
        ) : weatherCurrent.data ? (
          <>
            <div className="weather-hero">
              <div className="weather-temp-main">
                {formatTemperature(
                  weatherCurrent.data.temperature?.degrees,
                  weatherCurrent.data.temperature?.unit,
                  unitsSystem,
                )}
              </div>
              <div className="weather-hero-meta">
                <span>
                  Feels like{' '}
                  <strong>
                    {formatTemperature(
                      weatherCurrent.data.feelsLikeTemperature?.degrees,
                      weatherCurrent.data.feelsLikeTemperature?.unit,
                      unitsSystem,
                    )}
                  </strong>
                </span>
                <span>
                  Cloud cover{' '}
                  <strong>{weatherCurrent.data.cloudCover ?? 0}%</strong>
                </span>
              </div>
            </div>

            <div className="metric-grid">
              <div className="metric-tile">
                <span className="metric-label">
                  <Droplets size={13} /> Humidity
                </span>
                <span className="metric-value">
                  {weatherCurrent.data.relativeHumidity ?? '—'}%
                </span>
              </div>
              <div className="metric-tile">
                <span className="metric-label">
                  <Sun size={13} /> UV Index
                </span>
                <span className="metric-value">
                  {weatherCurrent.data.uvIndex ?? '—'}
                </span>
              </div>
              <div className="metric-tile">
                <span className="metric-label">
                  <Wind size={13} /> Wind
                </span>
                <span className="metric-value">
                  {formatWindSpeed(
                    weatherCurrent.data.wind?.speed?.value,
                    weatherCurrent.data.wind?.speed?.unit,
                    unitsSystem,
                  )}{' '}
                  {formatCardinal(weatherCurrent.data.wind?.direction?.cardinal)}
                </span>
              </div>
              <div className="metric-tile">
                <span className="metric-label">
                  <CloudSun size={13} /> Precip Chance
                </span>
                <span className="metric-value">
                  {weatherCurrent.data.precipitation?.probability?.percent ?? 0}%
                </span>
              </div>
            </div>
          </>
        ) : null}

        <div className="subsection">
          <div className="subsection-label">5-Day Daily Forecast</div>
          <div data-testid="weather-forecast-list" className="forecast-list">
            {weatherForecast.loading ? (
              <div className="card-skeleton">Loading 5-day forecast...</div>
            ) : weatherForecast.error ? (
              <div className="card-error" role="status">
                Forecast unavailable: {weatherForecast.error}
              </div>
            ) : weatherForecast.data?.forecastDays?.length ? (
              weatherForecast.data.forecastDays.slice(0, 5).map((day, index) => {
                const conditionText =
                  day.daytimeForecast?.weatherCondition?.description?.text ??
                  day.fullDayForecast?.weatherCondition?.description?.text ??
                  'Forecast';
                const precipPercent =
                  day.daytimeForecast?.precipitation?.probability?.percent ??
                  day.fullDayForecast?.precipitation?.probability?.percent ??
                  0;
                return (
                  <div
                    key={`${day.displayDate?.year ?? index}-${day.displayDate?.month ?? 0}-${day.displayDate?.day ?? index}`}
                    className="forecast-row"
                  >
                    <span className="forecast-day">
                      {index === 0 ? 'Today' : formatForecastDate(day.displayDate)}
                    </span>
                    <span className="forecast-cond" title={conditionText}>
                      {conditionText}
                    </span>
                    <span className="forecast-precip">{precipPercent}%</span>
                    <span className="forecast-temps">
                      <strong>
                        {formatTemperature(
                          day.maxTemperature?.degrees,
                          day.maxTemperature?.unit,
                          unitsSystem,
                        )}
                      </strong>
                      {' / '}
                      <span>
                        {formatTemperature(
                          day.minTemperature?.degrees,
                          day.minTemperature?.unit,
                          unitsSystem,
                        )}
                      </span>
                    </span>
                  </div>
                );
              })
            ) : (
              <div className="empty-note">No forecast entries available.</div>
            )}
          </div>
        </div>
      </section>

      {/* Air Quality API */}
      <section data-testid="air-quality-card" className="intel-card">
        <div className="card-header">
          <div className="card-title-group">
            <span className="card-icon icon-aqi">
              <Gauge size={16} />
            </span>
            <div>
              <h2 className="card-title">Air Quality Index</h2>
              <p className="card-subtitle">
                {primaryAqi?.displayName ?? 'Air Quality API'}
              </p>
            </div>
          </div>
          {primaryAqi?.dominantPollutant && (
            <span className="status-badge">
              Dominant: {primaryAqi.dominantPollutant.toUpperCase()}
            </span>
          )}
        </div>

        {airQuality.loading ? (
          <div className="card-skeleton">Loading air quality metrics...</div>
        ) : airQuality.error ? (
          <div className="card-error" role="status">
            Air Quality API unavailable: {airQuality.error}
          </div>
        ) : airQuality.data ? (
          <>
            <div className="aqi-hero">
              <div
                className="aqi-badge"
                style={{
                  backgroundColor: formatGoogleColor(primaryAqi?.color, '#16a34a'),
                }}
              >
                <span className="aqi-badge-num">
                  {primaryAqi?.aqiDisplay ?? primaryAqi?.aqi ?? '—'}
                </span>
                <span className="aqi-badge-code">
                  {primaryAqi?.code === 'usa_epa' ? 'US AQI' : 'UAQI'}
                </span>
              </div>
              <div className="aqi-summary">
                <div className="aqi-category">
                  {primaryAqi?.category ?? 'Air quality measured'}
                </div>
                {secondaryAqi && (
                  <div className="aqi-secondary">
                    {secondaryAqi.displayName}: {secondaryAqi.aqiDisplay ?? secondaryAqi.aqi} (
                    {secondaryAqi.category})
                  </div>
                )}
              </div>
            </div>

            {airQuality.data.pollutants && airQuality.data.pollutants.length > 0 && (
              <div className="pollutant-grid">
                {airQuality.data.pollutants.slice(0, 6).map((pollutant) => (
                  <div key={pollutant.code ?? pollutant.displayName} className="pollutant-chip">
                    <span className="pollutant-name">{pollutant.displayName}</span>
                    <span className="pollutant-val">
                      {typeof pollutant.concentration?.value === 'number'
                        ? pollutant.concentration.value.toFixed(1)
                        : '—'}{' '}
                      {formatPollutantUnit(pollutant.concentration?.units)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {airQuality.data.healthRecommendations && (
              <div className="subsection">
                <div className="audience-tabs" role="tablist" aria-label="Health guidance audience">
                  {DEMOGRAPHIC_LABELS.filter(
                    (d) => airQuality.data?.healthRecommendations?.[d.key],
                  ).map((d) => (
                    <button
                      key={d.key}
                      type="button"
                      role="tab"
                      aria-selected={selectedAudience === d.key}
                      className={`audience-tab ${selectedAudience === d.key ? 'active' : ''}`}
                      onClick={() => setSelectedAudience(d.key)}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
                <p className="guidance-text">
                  <ShieldAlert size={14} className="guidance-icon" />
                  <span>
                    {airQuality.data.healthRecommendations[selectedAudience] ??
                      airQuality.data.healthRecommendations.generalPopulation}
                  </span>
                </p>
              </div>
            )}
          </>
        ) : null}
      </section>

      {/* Pollen API */}
      <section data-testid="pollen-card" className="intel-card">
        <div className="card-header">
          <div className="card-title-group">
            <span className="card-icon icon-pollen">
              <Flower2 size={16} />
            </span>
            <div>
              <h2 className="card-title">Pollen &amp; Allergens</h2>
              <p className="card-subtitle">Tree, Grass &amp; Weed UPI Forecast</p>
            </div>
          </div>
          {pollen.data?.regionCode && (
            <span className="status-badge">Region {pollen.data.regionCode}</span>
          )}
        </div>

        {pollen.loading ? (
          <div className="card-skeleton">Loading pollen forecast...</div>
        ) : pollen.error ? (
          <div className="card-error" role="status">
            Pollen API unavailable: {pollen.error}
          </div>
        ) : todayPollen ? (
          <>
            <div className="pollen-types">
              {(todayPollen.pollenTypeInfo ?? []).map((typeInfo) => {
                const upi = typeInfo.indexInfo?.value ?? 0;
                const badgeColor = getUpiBadgeColor(upi);
                const TypeIcon =
                  typeInfo.code === 'TREE'
                    ? TreeDeciduous
                    : typeInfo.code === 'GRASS'
                      ? Leaf
                      : Flower2;
                return (
                  <div key={typeInfo.code ?? typeInfo.displayName} className="pollen-type-row">
                    <div className="pollen-type-head">
                      <span className="pollen-type-name">
                        <TypeIcon size={14} />
                        {typeInfo.displayName ?? typeInfo.code}
                      </span>
                      <span
                        className="pollen-upi-pill"
                        style={{ backgroundColor: badgeColor }}
                      >
                        UPI {upi}/5 &middot; {typeInfo.indexInfo?.category ?? 'None'}
                      </span>
                    </div>
                    <div className="pollen-bar-track">
                      <div
                        className="pollen-bar-fill"
                        style={{
                          width: `${Math.max(8, (upi / 5) * 100)}%`,
                          backgroundColor: badgeColor,
                        }}
                      />
                    </div>
                    <div className="pollen-meta-row">
                      <span>{typeInfo.inSeason ? 'In season' : 'Out of season'}</span>
                      {typeInfo.indexInfo?.indexDescription && (
                        <span>{typeInfo.indexInfo.indexDescription}</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {todayPollen.plantInfo && todayPollen.plantInfo.length > 0 && (
              <div className="subsection">
                <div className="subsection-label">Active Local Plant Allergens</div>
                <div className="plant-chips">
                  {todayPollen.plantInfo
                    .filter((p) => p.inSeason || (p.indexInfo?.value ?? 0) > 0)
                    .slice(0, 6)
                    .map((plant) => (
                      <span key={plant.code ?? plant.displayName} className="plant-chip">
                        {plant.displayName}
                        {typeof plant.indexInfo?.value === 'number'
                          ? ` (${plant.indexInfo.category ?? plant.indexInfo.value})`
                          : ''}
                      </span>
                    ))}
                  {todayPollen.plantInfo.every(
                    (p) => !p.inSeason && (p.indexInfo?.value ?? 0) === 0,
                  ) && (
                    <span className="empty-note">
                      Low seasonal plant activity detected today.
                    </span>
                  )}
                </div>
              </div>
            )}

            {todayPollen.pollenTypeInfo?.some(
              (t) => t.healthRecommendations && t.healthRecommendations.length > 0,
            ) && (
              <p className="guidance-text">
                {
                  todayPollen.pollenTypeInfo.find(
                    (t) => t.healthRecommendations && t.healthRecommendations.length > 0,
                  )?.healthRecommendations?.[0]
                }
              </p>
            )}
          </>
        ) : (
          <div className="empty-note">No pollen forecast data returned for this region.</div>
        )}
      </section>

      {/* Solar API: Building Insights */}
      <section data-testid="solar-card" className="intel-card">
        <div className="card-header">
          <div className="card-title-group">
            <span className="card-icon icon-solar">
              <Zap size={16} />
            </span>
            <div>
              <h2 className="card-title">Rooftop Solar Potential</h2>
              <p className="card-subtitle">Solar API Building Insights</p>
            </div>
          </div>
          {solar.data?.covered && solar.data.imageryQuality && (
            <span className="status-badge">
              {solar.data.imageryQuality} Imagery
            </span>
          )}
        </div>

        {solar.loading ? (
          <div className="card-skeleton">Analyzing rooftop solar geometry...</div>
        ) : solar.error ? (
          <div className="card-error" role="status">
            Solar API unavailable: {solar.error}
          </div>
        ) : solar.data && solar.data.covered ? (
          (() => {
            const sp = solar.data.solarPotential;
            const panels = sp?.maxArrayPanelsCount ?? 0;
            const watts = sp?.panelCapacityWatts ?? 400;
            const arrayKw = (panels * watts) / 1000;
            const sunshineHours = sp?.maxSunshineHoursPerYear ?? 0;
            const maxEnergyKwh =
              sp?.solarPanelConfigs && sp.solarPanelConfigs.length > 0
                ? sp.solarPanelConfigs[sp.solarPanelConfigs.length - 1]?.yearlyEnergyDcKwh
                : undefined;
            const carbonFactor = sp?.carbonOffsetFactorKgPerMwh ?? 0;
            const annualCo2Kg =
              typeof maxEnergyKwh === 'number' && carbonFactor > 0
                ? Math.round((maxEnergyKwh / 1000) * carbonFactor)
                : null;

            return (
              <>
                <div className="metric-grid">
                  <div className="metric-tile">
                    <span className="metric-label">Max Solar Panels</span>
                    <span className="metric-value">
                      {panels.toLocaleString('en-US')} panels
                    </span>
                  </div>
                  <div className="metric-tile">
                    <span className="metric-label">Array Capacity</span>
                    <span className="metric-value">{arrayKw.toFixed(1)} kW DC</span>
                  </div>
                  <div className="metric-tile">
                    <span className="metric-label">Annual Sunshine</span>
                    <span className="metric-value">
                      {Math.round(sunshineHours).toLocaleString('en-US')} hrs/yr
                    </span>
                  </div>
                  <div className="metric-tile">
                    <span className="metric-label">Total Roof Area</span>
                    <span className="metric-value">
                      {formatRoofArea(sp?.wholeRoofStats?.areaMeters2, unitsSystem)}
                    </span>
                  </div>
                </div>

                <div className="solar-footer-stats">
                  <div>
                    <span className="solar-stat-label">Carbon Offset Factor:</span>{' '}
                    <strong>{Math.round(carbonFactor)} kg CO₂/MWh</strong>
                  </div>
                  {annualCo2Kg !== null && (
                    <div>
                      <span className="solar-stat-label">Est. Annual CO₂ Offset:</span>{' '}
                      <strong>{annualCo2Kg.toLocaleString('en-US')} kg/yr</strong>
                    </div>
                  )}
                  {solar.data.imageryDate && (
                    <div className="solar-imagery-date">
                      Aerial capture: {solar.data.imageryDate.year}-
                      {String(solar.data.imageryDate.month).padStart(2, '0')}-
                      {String(solar.data.imageryDate.day).padStart(2, '0')}
                    </div>
                  )}
                </div>
              </>
            );
          })()
        ) : solar.data && !solar.data.covered ? (
          <div data-testid="solar-non-coverage" className="solar-non-coverage">
            <strong>No rooftop building coverage at these coordinates</strong>
            <p>
              {solar.data.message ??
                'No building rooftop found within 50m. Click directly on a building on the map or search a street address.'}
            </p>
          </div>
        ) : null}
      </section>
    </aside>
  );
}
