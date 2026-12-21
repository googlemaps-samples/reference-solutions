import { useState } from 'react';
import {
  AlertCircle,
  CloudSun,
  Compass,
  Droplets,
  Leaf,
  MapPin,
  Sun,
  Wind,
  Zap,
} from 'lucide-react';
import type {
  ActiveLocation,
  EnvironmentalSnapshot,
  UnitsSystem,
} from '../types/environmental';
import {
  formatArea,
  formatCardinal,
  formatCoords,
  formatDisplayDate,
  formatPollutantUnit,
  formatRgbColor,
  formatTemperature,
  formatWeatherIconUrl,
  formatWindSpeed,
} from '../utils/formatters';

interface EnvironmentalSidebarProps {
  activeLocation: ActiveLocation;
  unitsSystem: UnitsSystem;
  snapshot: EnvironmentalSnapshot;
  hasApiKey: boolean;
}

const AUDIENCE_LABELS: Record<string, string> = {
  generalPopulation: 'General',
  athletes: 'Outdoor',
  lungDiseasePopulation: 'Sensitive',
  children: 'Children',
  elderly: 'Elderly',
};

export function EnvironmentalSidebar({
  activeLocation,
  unitsSystem,
  snapshot,
  hasApiKey,
}: EnvironmentalSidebarProps) {
  const [selectedAudience, setSelectedAudience] = useState<string>('generalPopulation');

  const { weatherCurrent, weatherForecast, airQuality, pollen, solar } = snapshot;

  // Prefer US EPA local AQI when present, otherwise Universal AQI
  const indexes = airQuality.data?.indexes ?? [];
  const primaryAqi =
    indexes.find((idx) => idx.code === 'usa_epa') ??
    indexes.find((idx) => idx.code === 'uaqi') ??
    indexes[0];
  const secondaryAqi = indexes.find((idx) => idx.code !== primaryAqi?.code);
  const aqiColor = formatRgbColor(primaryAqi?.color, '#16a34a');

  const healthRecs = airQuality.data?.healthRecommendations ?? {};
  const availableAudiences = Object.keys(AUDIENCE_LABELS).filter(
    (key) => Boolean(healthRecs[key as keyof typeof healthRecs]),
  );
  const activeAudienceKey = availableAudiences.includes(selectedAudience)
    ? selectedAudience
    : availableAudiences[0] ?? 'generalPopulation';
  const activeHealthText =
    healthRecs[activeAudienceKey as keyof typeof healthRecs] ??
    'No advisory message returned for this location.';

  // Today's pollen summary (day 0)
  const todayPollen = pollen.data?.dailyInfo?.[0];
  const pollenTypes = todayPollen?.pollenTypeInfo ?? [];
  const activePlants = (todayPollen?.plantInfo ?? []).filter(
    (p) => p.inSeason || (p.indexInfo?.value ?? 0) > 0,
  );
  const pollenGuidance =
    pollenTypes.find((t) => (t.healthRecommendations?.length ?? 0) > 0)?.healthRecommendations?.[0] ??
    null;

  // Solar calculations
  const solarPotential = solar.data?.solarPotential;
  const maxPanels = solarPotential?.maxArrayPanelsCount;
  const panelWatts = solarPotential?.panelCapacityWatts ?? 400;
  const arrayKw =
    typeof maxPanels === 'number' ? ((maxPanels * panelWatts) / 1000).toFixed(1) : null;
  const maxSunHours = solarPotential?.maxSunshineHoursPerYear;
  const roofArea = solarPotential?.wholeRoofStats?.areaMeters2 ?? solarPotential?.maxArrayAreaMeters2;
  const carbonOffsetKgPerMwh = solarPotential?.carbonOffsetFactorKgPerMwh;
  const topConfig = solarPotential?.solarPanelConfigs?.at(-1);
  const yearlyKwh = topConfig?.yearlyEnergyDcKwh;

  const currentIconUrl = formatWeatherIconUrl(
    weatherCurrent.data?.weatherCondition?.iconBaseUri,
  );

  return (
    <aside className="sidebar" data-testid="environmental-sidebar">
      {!hasApiKey && (
        <div className="setup-banner" role="alert">
          <AlertCircle size={18} />
          <div>
            <strong>API key not configured</strong>
            <p>
              Set <code>VITE_GOOGLE_MAPS_API_KEY</code> in <code>.env.local</code> to load live
              Google Maps, Weather, Air Quality, Pollen, and Solar telemetry.
            </p>
          </div>
        </div>
      )}

      {/* Selected Location Summary Card */}
      <section className="panel-card location-card" data-testid="selected-location-card">
        <div className="card-header">
          <div className="card-title-group">
            <MapPin size={17} className="icon-teal" />
            <h2>Inspected Location</h2>
          </div>
          <span className="source-pill">
            {activeLocation.source === 'seed'
              ? 'Phoenix Seed'
              : activeLocation.source === 'search'
                ? 'Places Search'
                : 'Map Click'}
          </span>
        </div>

        <div className="location-name">{activeLocation.name}</div>
        <div className="location-address">{activeLocation.formattedAddress}</div>
        <div className="location-meta-row">
          <span className="coords-chip">
            <Compass size={13} />
            {formatCoords(activeLocation.lat, activeLocation.lng)}
          </span>
          <span className="instruction-note">Click any building rooftop to inspect</span>
        </div>
      </section>

      {/* Weather Card + 5-Day Forecast */}
      <section className="panel-card" data-testid="weather-card">
        <div className="card-header">
          <div className="card-title-group">
            <CloudSun size={17} className="icon-sky" />
            <h2>Weather &amp; 5-Day Forecast</h2>
          </div>
          <span className="unit-tag">{unitsSystem === 'IMPERIAL' ? '°F / mph' : '°C / km/h'}</span>
        </div>

        {weatherCurrent.status === 'loading' && (
          <div className="state-skeleton">Loading live weather conditions…</div>
        )}

        {weatherCurrent.status === 'error' && (
          <div className="state-notice state-error">
            <AlertCircle size={15} />
            <span>{weatherCurrent.errorMessage}</span>
          </div>
        )}

        {weatherCurrent.status === 'success' && weatherCurrent.data && (
          <div className="weather-current-body">
            <div className="weather-hero">
              <div className="weather-temp-block">
                {currentIconUrl && (
                  <img
                    src={currentIconUrl}
                    alt={weatherCurrent.data.weatherCondition?.description?.text ?? 'Weather'}
                    className="weather-hero-icon"
                  />
                )}
                <div>
                  <div className="weather-temp-value">
                    {formatTemperature(weatherCurrent.data.temperature)}
                  </div>
                  <div className="weather-condition-text">
                    {weatherCurrent.data.weatherCondition?.description?.text ?? 'Current conditions'}
                  </div>
                </div>
              </div>
              <div className="weather-feels-like">
                Feels like{' '}
                <strong>{formatTemperature(weatherCurrent.data.feelsLikeTemperature)}</strong>
              </div>
            </div>

            <div className="metrics-grid-4">
              <div className="metric-tile">
                <span className="metric-label">
                  <Droplets size={12} /> Humidity
                </span>
                <span className="metric-val">
                  {weatherCurrent.data.relativeHumidity ?? '--'}%
                </span>
              </div>
              <div className="metric-tile">
                <span className="metric-label">
                  <Sun size={12} /> UV Index
                </span>
                <span className="metric-val">{weatherCurrent.data.uvIndex ?? '--'}</span>
              </div>
              <div className="metric-tile">
                <span className="metric-label">
                  <Wind size={12} /> Wind
                </span>
                <span className="metric-val">
                  {formatWindSpeed(weatherCurrent.data.wind?.speed)}{' '}
                  {formatCardinal(weatherCurrent.data.wind?.direction?.cardinal)}
                </span>
              </div>
              <div className="metric-tile">
                <span className="metric-label">Precip</span>
                <span className="metric-val">
                  {weatherCurrent.data.precipitation?.probability?.percent ?? 0}%
                </span>
              </div>
            </div>
          </div>
        )}

        <div className="forecast-section">
          <div className="subsection-label">5-Day Outlook</div>
          {weatherForecast.status === 'loading' && (
            <div className="state-skeleton">Loading 5-day forecast…</div>
          )}
          {weatherForecast.status === 'error' && (
            <div className="state-notice state-error">
              <AlertCircle size={15} />
              <span>{weatherForecast.errorMessage}</span>
            </div>
          )}
          {weatherForecast.status === 'success' && (
            <div className="forecast-list" data-testid="weather-forecast-list">
              {(weatherForecast.data?.forecastDays ?? []).slice(0, 5).map((day, idx) => {
                const part = day.daytimeForecast ?? day.fullDayForecast ?? day.nighttimeForecast;
                const iconUrl = formatWeatherIconUrl(part?.weatherCondition?.iconBaseUri);
                return (
                  <div
                    key={`${day.displayDate?.year ?? 0}-${day.displayDate?.month ?? 0}-${day.displayDate?.day ?? idx}`}
                    className="forecast-row"
                  >
                    <span className="forecast-day">{formatDisplayDate(day.displayDate, idx)}</span>
                    <span className="forecast-cond">
                      {iconUrl && (
                        <img
                          src={iconUrl}
                          alt={part?.weatherCondition?.description?.text ?? 'Forecast'}
                          className="forecast-icon"
                        />
                      )}
                      <span>{part?.weatherCondition?.description?.text ?? 'Forecast'}</span>
                    </span>
                    <span className="forecast-precip">
                      {part?.precipitation?.probability?.percent ?? 0}%
                    </span>
                    <span className="forecast-temps">
                      <strong>{formatTemperature(day.maxTemperature)}</strong>
                      <span className="temp-sep">/</span>
                      <span>{formatTemperature(day.minTemperature)}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Air Quality Card */}
      <section className="panel-card" data-testid="air-quality-card">
        <div className="card-header">
          <div className="card-title-group">
            <Wind size={17} className="icon-emerald" />
            <h2>Air Quality Index</h2>
          </div>
          {primaryAqi && <span className="unit-tag">{primaryAqi.displayName}</span>}
        </div>

        {airQuality.status === 'loading' && (
          <div className="state-skeleton">Loading air quality telemetry…</div>
        )}

        {airQuality.status === 'error' && (
          <div className="state-notice state-error">
            <AlertCircle size={15} />
            <span>{airQuality.errorMessage}</span>
          </div>
        )}

        {airQuality.status === 'success' && airQuality.data && (
          <div className="aqi-body">
            <div className="aqi-hero-row">
              <div className="aqi-badge" style={{ borderColor: aqiColor }}>
                <span className="aqi-dot" style={{ backgroundColor: aqiColor }} />
                <span className="aqi-score">{primaryAqi?.aqiDisplay ?? primaryAqi?.aqi ?? '--'}</span>
              </div>
              <div className="aqi-summary">
                <div className="aqi-category">{primaryAqi?.category ?? 'Air quality measured'}</div>
                <div className="aqi-submeta">
                  Dominant pollutant:{' '}
                  <strong>{(primaryAqi?.dominantPollutant ?? 'N/A').toUpperCase()}</strong>
                  {secondaryAqi ? ` · ${secondaryAqi.displayName}: ${secondaryAqi.aqiDisplay ?? secondaryAqi.aqi}` : ''}
                </div>
              </div>
            </div>

            {(airQuality.data.pollutants?.length ?? 0) > 0 && (
              <div className="pollutants-grid">
                {airQuality.data.pollutants?.slice(0, 6).map((pollutant) => (
                  <div key={pollutant.code} className="pollutant-chip">
                    <div className="pollutant-name">{pollutant.displayName}</div>
                    <div className="pollutant-val">
                      {pollutant.concentration
                        ? `${pollutant.concentration.value.toFixed(1)} ${formatPollutantUnit(pollutant.concentration.units)}`
                        : '--'}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {availableAudiences.length > 0 && (
              <div className="health-box">
                <div className="audience-tabs" role="tablist" aria-label="Health guidance audience">
                  {availableAudiences.map((key) => (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={activeAudienceKey === key}
                      className={`audience-tab ${activeAudienceKey === key ? 'active' : ''}`}
                      onClick={() => setSelectedAudience(key)}
                    >
                      {AUDIENCE_LABELS[key]}
                    </button>
                  ))}
                </div>
                <p className="health-text">{activeHealthText}</p>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Pollen Card */}
      <section className="panel-card" data-testid="pollen-card">
        <div className="card-header">
          <div className="card-title-group">
            <Leaf size={17} className="icon-lime" />
            <h2>Pollen Forecast</h2>
          </div>
          {pollen.data?.regionCode && <span className="unit-tag">{pollen.data.regionCode}</span>}
        </div>

        {pollen.status === 'loading' && (
          <div className="state-skeleton">Loading pollen index &amp; allergens…</div>
        )}

        {pollen.status === 'non-coverage' && (
          <div className="state-notice state-muted">
            <AlertCircle size={15} />
            <span>{pollen.errorMessage ?? 'Pollen data unavailable for this region.'}</span>
          </div>
        )}

        {pollen.status === 'error' && (
          <div className="state-notice state-error">
            <AlertCircle size={15} />
            <span>{pollen.errorMessage}</span>
          </div>
        )}

        {pollen.status === 'success' && (
          <div className="pollen-body">
            <div className="pollen-types-grid">
              {pollenTypes.map((typeItem) => {
                const score = typeItem.indexInfo?.value ?? 0;
                const category = typeItem.indexInfo?.category ?? (typeItem.inSeason ? 'Low' : 'None');
                const barColor = formatRgbColor(typeItem.indexInfo?.color, '#65a30d');
                return (
                  <div key={typeItem.code} className="pollen-type-card">
                    <div className="pollen-type-top">
                      <span className="pollen-type-name">{typeItem.displayName}</span>
                      <span className={`season-pill ${typeItem.inSeason ? 'in-season' : ''}`}>
                        {typeItem.inSeason ? 'In Season' : 'Off'}
                      </span>
                    </div>
                    <div className="pollen-score-row">
                      <span className="pollen-score">UPI {score}/5</span>
                      <span className="pollen-cat">{category}</span>
                    </div>
                    <div className="pollen-bar-track">
                      <div
                        className="pollen-bar-fill"
                        style={{
                          width: `${Math.max(8, (score / 5) * 100)}%`,
                          backgroundColor: barColor,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {activePlants.length > 0 && (
              <div className="allergens-row">
                <span className="subsection-label">Active Plant Allergens:</span>
                <div className="allergen-chips">
                  {activePlants.slice(0, 5).map((plant) => (
                    <span
                      key={plant.code}
                      className="allergen-chip"
                      title={plant.plantDescription?.crossReaction ?? plant.displayName}
                    >
                      {plant.displayName}
                      {plant.indexInfo?.category ? ` · ${plant.indexInfo.category}` : ''}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {pollenGuidance && <p className="health-text">{pollenGuidance}</p>}
          </div>
        )}
      </section>

      {/* Rooftop Solar Building Insights Card */}
      <section className="panel-card" data-testid="solar-card">
        <div className="card-header">
          <div className="card-title-group">
            <Zap size={17} className="icon-amber" />
            <h2>Rooftop Solar Potential</h2>
          </div>
          {solar.data?.imageryQuality && (
            <span className="unit-tag">{solar.data.imageryQuality} Imagery</span>
          )}
        </div>

        {solar.status === 'loading' && (
          <div className="state-skeleton">Scanning rooftop geometry &amp; annual irradiance…</div>
        )}

        {solar.status === 'non-coverage' && (
          <div className="solar-fallback" data-testid="solar-non-coverage">
            <AlertCircle size={17} />
            <div>
              <strong>Rooftop Solar Coverage Unavailable</strong>
              <p>
                {solar.errorMessage ??
                  'No building rooftop found within 50m of these coordinates.'}{' '}
                Click directly on a building rooftop on the map (or switch to Hybrid satellite view)
                to inspect its solar potential.
              </p>
            </div>
          </div>
        )}

        {solar.status === 'error' && (
          <div className="state-notice state-error">
            <AlertCircle size={15} />
            <span>{solar.errorMessage}</span>
          </div>
        )}

        {solar.status === 'success' && solarPotential && (
          <div className="solar-body">
            <div className="metrics-grid-2">
              <div className="solar-stat">
                <span className="metric-label">Max Array Capacity</span>
                <span className="solar-stat-val">
                  {maxPanels ?? '--'} panels
                  {arrayKw ? <small> ({arrayKw} kW DC)</small> : null}
                </span>
              </div>
              <div className="solar-stat">
                <span className="metric-label">Annual Sunshine</span>
                <span className="solar-stat-val">
                  {typeof maxSunHours === 'number'
                    ? `${Math.round(maxSunHours).toLocaleString('en-US')} hrs/yr`
                    : '--'}
                </span>
              </div>
              <div className="solar-stat">
                <span className="metric-label">Usable Roof Area</span>
                <span className="solar-stat-val">{formatArea(roofArea, unitsSystem)}</span>
              </div>
              <div className="solar-stat">
                <span className="metric-label">Carbon Offset Factor</span>
                <span className="solar-stat-val">
                  {typeof carbonOffsetKgPerMwh === 'number'
                    ? `${Math.round(carbonOffsetKgPerMwh)} kg CO₂/MWh`
                    : '--'}
                </span>
              </div>
            </div>

            {typeof yearlyKwh === 'number' && (
              <div className="solar-footnote">
                Optimal {topConfig?.panelsCount ?? maxPanels}-panel layout estimates{' '}
                <strong>{Math.round(yearlyKwh).toLocaleString('en-US')} kWh/yr</strong> DC generation
                {solar.data?.imageryDate
                  ? ` · Imagery ${solar.data.imageryDate.year}-${String(solar.data.imageryDate.month).padStart(2, '0')}`
                  : ''}
                .
              </div>
            )}
          </div>
        )}
      </section>
    </aside>
  );
}
