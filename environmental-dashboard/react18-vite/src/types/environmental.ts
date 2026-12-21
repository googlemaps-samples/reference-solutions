export type UnitsSystem = 'IMPERIAL' | 'METRIC';
export type MapDisplayType = 'roadmap' | 'hybrid';

export interface ActiveLocation {
  name: string;
  formattedAddress: string;
  lat: number;
  lng: number;
  placeId?: string;
  source: 'seed' | 'search' | 'map-click';
}

export interface TemperatureValue {
  degrees?: number;
  unit?: 'CELSIUS' | 'FAHRENHEIT';
}

export interface WeatherCondition {
  iconBaseUri?: string;
  description?: {
    text?: string;
    languageCode?: string;
  };
  type?: string;
}

export interface WeatherCurrentResponse {
  currentTime?: string;
  timeZone?: { id?: string };
  isDaytime?: boolean;
  weatherCondition?: WeatherCondition;
  temperature?: TemperatureValue;
  feelsLikeTemperature?: TemperatureValue;
  relativeHumidity?: number;
  uvIndex?: number;
  precipitation?: {
    probability?: { percent?: number; type?: string };
    qpf?: { quantity?: number; unit?: string };
  };
  wind?: {
    direction?: { degrees?: number; cardinal?: string };
    speed?: { value?: number; unit?: string };
    gust?: { value?: number; unit?: string };
  };
  cloudCover?: number;
}

export interface ForecastDayPart {
  weatherCondition?: WeatherCondition;
  relativeHumidity?: number;
  uvIndex?: number;
  precipitation?: {
    probability?: { percent?: number; type?: string };
    qpf?: { quantity?: number; unit?: string };
  };
  cloudCover?: number;
}

export interface ForecastDay {
  displayDate?: { year: number; month: number; day: number };
  daytimeForecast?: ForecastDayPart;
  nighttimeForecast?: ForecastDayPart;
  fullDayForecast?: ForecastDayPart;
  maxTemperature?: TemperatureValue;
  minTemperature?: TemperatureValue;
  sunEvents?: { sunriseTime?: string; sunsetTime?: string };
}

export interface WeatherForecastResponse {
  forecastDays?: ForecastDay[];
  timeZone?: { id?: string };
}

export interface RgbColor {
  red?: number;
  green?: number;
  blue?: number;
  alpha?: number;
}

export interface AirQualityIndexItem {
  code: string;
  displayName: string;
  aqi?: number;
  aqiDisplay?: string;
  color?: RgbColor;
  category?: string;
  dominantPollutant?: string;
}

export interface PollutantItem {
  code: string;
  displayName: string;
  fullName?: string;
  concentration?: {
    value: number;
    units: string;
  };
  additionalInfo?: {
    sources?: string;
    effects?: string;
  };
}

export interface AirQualityCurrentResponse {
  dateTime?: string;
  regionCode?: string;
  indexes?: AirQualityIndexItem[];
  pollutants?: PollutantItem[];
  healthRecommendations?: {
    generalPopulation?: string;
    elderly?: string;
    lungDiseasePopulation?: string;
    heartDiseasePopulation?: string;
    athletes?: string;
    pregnantWomen?: string;
    children?: string;
  };
}

export interface PollenIndexInfo {
  code?: string;
  displayName?: string;
  value?: number;
  category?: string;
  indexDescription?: string;
  color?: RgbColor;
}

export interface PollenTypeInfo {
  code: 'GRASS' | 'TREE' | 'WEED' | string;
  displayName: string;
  inSeason?: boolean;
  indexInfo?: PollenIndexInfo;
  healthRecommendations?: string[];
}

export interface PollenPlantInfo {
  code: string;
  displayName: string;
  inSeason?: boolean;
  indexInfo?: PollenIndexInfo;
  plantDescription?: {
    type?: string;
    family?: string;
    season?: string;
    crossReaction?: string;
    picture?: string;
    pictureCloseup?: string;
  };
}

export interface PollenDailyInfo {
  date?: { year: number; month: number; day: number };
  pollenTypeInfo?: PollenTypeInfo[];
  plantInfo?: PollenPlantInfo[];
}

export interface PollenForecastResponse {
  regionCode?: string;
  dailyInfo?: PollenDailyInfo[];
}

export interface SolarLatLng {
  latitude: number;
  longitude: number;
}

export interface SolarBuildingInsightsResponse {
  name?: string;
  center?: SolarLatLng;
  boundingBox?: {
    sw: SolarLatLng;
    ne: SolarLatLng;
  };
  imageryDate?: { year: number; month: number; day: number };
  imageryQuality?: 'HIGH' | 'MEDIUM' | 'BASE';
  postalCode?: string;
  administrativeArea?: string;
  regionCode?: string;
  solarPotential?: {
    maxArrayPanelsCount?: number;
    panelCapacityWatts?: number;
    panelHeightMeters?: number;
    panelWidthMeters?: number;
    panelLifetimeYears?: number;
    maxArrayAreaMeters2?: number;
    maxSunshineHoursPerYear?: number;
    carbonOffsetFactorKgPerMwh?: number;
    wholeRoofStats?: {
      areaMeters2?: number;
      groundAreaMeters2?: number;
    };
    roofSegmentStats?: Array<{
      pitchDegrees?: number;
      azimuthDegrees?: number;
      stats?: { areaMeters2?: number };
    }>;
    solarPanelConfigs?: Array<{
      panelsCount?: number;
      yearlyEnergyDcKwh?: number;
    }>;
  };
}

export interface PanelResult<T> {
  status: 'idle' | 'loading' | 'success' | 'non-coverage' | 'error';
  data: T | null;
  errorMessage?: string;
}

export interface EnvironmentalSnapshot {
  weatherCurrent: PanelResult<WeatherCurrentResponse>;
  weatherForecast: PanelResult<WeatherForecastResponse>;
  airQuality: PanelResult<AirQualityCurrentResponse>;
  pollen: PanelResult<PollenForecastResponse>;
  solar: PanelResult<SolarBuildingInsightsResponse>;
}
