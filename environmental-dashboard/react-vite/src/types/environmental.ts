export type UnitsSystem = 'IMPERIAL' | 'METRIC';
export type MapTypeMode = 'roadmap' | 'hybrid';

export interface LocationSelection {
  lat: number;
  lng: number;
  name: string;
  address: string;
  source: 'seed' | 'search' | 'map-click';
}

export interface WeatherTemperature {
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

export interface WeatherWind {
  direction?: {
    degrees?: number;
    cardinal?: string;
  };
  speed?: {
    value?: number;
    unit?: string;
  };
  gust?: {
    value?: number;
    unit?: string;
  };
}

export interface WeatherPrecipitation {
  probability?: {
    percent?: number;
    type?: string;
  };
  qpf?: {
    quantity?: number;
    unit?: string;
  };
}

export interface WeatherCurrentResponse {
  currentTime?: string;
  timeZone?: {
    id?: string;
  };
  weatherCondition?: WeatherCondition;
  temperature?: WeatherTemperature;
  feelsLikeTemperature?: WeatherTemperature;
  relativeHumidity?: number;
  uvIndex?: number;
  wind?: WeatherWind;
  precipitation?: WeatherPrecipitation;
  cloudCover?: number;
  isDaytime?: boolean;
}

export interface WeatherForecastDay {
  displayDate?: {
    year: number;
    month: number;
    day: number;
  };
  daytimeForecast?: {
    weatherCondition?: WeatherCondition;
    relativeHumidity?: number;
    uvIndex?: number;
    precipitation?: WeatherPrecipitation;
    wind?: WeatherWind;
  };
  nighttimeForecast?: {
    weatherCondition?: WeatherCondition;
  };
  fullDayForecast?: {
    weatherCondition?: WeatherCondition;
    precipitation?: WeatherPrecipitation;
  };
  maxTemperature?: WeatherTemperature;
  minTemperature?: WeatherTemperature;
}

export interface WeatherForecastResponse {
  forecastDays?: WeatherForecastDay[];
  timeZone?: {
    id?: string;
  };
}

export interface GoogleColor {
  red?: number;
  green?: number;
  blue?: number;
  alpha?: number;
}

export interface AirQualityIndex {
  code?: string;
  displayName?: string;
  aqi?: number;
  aqiDisplay?: string;
  color?: GoogleColor;
  category?: string;
  dominantPollutant?: string;
}

export interface AirQualityPollutant {
  code?: string;
  displayName?: string;
  fullName?: string;
  concentration?: {
    value?: number;
    units?: string;
  };
  additionalInfo?: {
    sources?: string;
    effects?: string;
  };
}

export interface AirQualityHealthRecommendations {
  generalPopulation?: string;
  elderly?: string;
  lungDiseasePopulation?: string;
  heartDiseasePopulation?: string;
  athletes?: string;
  pregnantWomen?: string;
  children?: string;
}

export interface AirQualityCurrentResponse {
  dateTime?: string;
  regionCode?: string;
  indexes?: AirQualityIndex[];
  pollutants?: AirQualityPollutant[];
  healthRecommendations?: AirQualityHealthRecommendations;
}

export interface PollenIndexInfo {
  code?: string;
  displayName?: string;
  value?: number;
  category?: string;
  indexDescription?: string;
  color?: GoogleColor;
}

export interface PollenTypeInfo {
  code?: 'TREE' | 'GRASS' | 'WEED' | string;
  displayName?: string;
  inSeason?: boolean;
  indexInfo?: PollenIndexInfo;
  healthRecommendations?: string[];
}

export interface PollenPlantInfo {
  code?: string;
  displayName?: string;
  inSeason?: boolean;
  indexInfo?: PollenIndexInfo;
  plantDescription?: {
    type?: string;
    family?: string;
    season?: string;
    crossReaction?: string;
  };
}

export interface PollenDayInfo {
  date?: {
    year: number;
    month: number;
    day: number;
  };
  pollenTypeInfo?: PollenTypeInfo[];
  plantInfo?: PollenPlantInfo[];
}

export interface PollenForecastResponse {
  regionCode?: string;
  dailyInfo?: PollenDayInfo[];
}

export interface SolarLatLng {
  latitude: number;
  longitude: number;
}

export interface SolarBoundingBox {
  sw: SolarLatLng;
  ne: SolarLatLng;
}

export interface SolarPotential {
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
    sunshineQuantiles?: number[];
    groundAreaMeters2?: number;
  };
  solarPanelConfigs?: Array<{
    panelsCount?: number;
    yearlyEnergyDcKwh?: number;
  }>;
}

export interface SolarCoveredResponse {
  covered: true;
  name?: string;
  center?: SolarLatLng;
  boundingBox?: SolarBoundingBox;
  imageryDate?: {
    year: number;
    month: number;
    day: number;
  };
  imageryQuality?: 'HIGH' | 'MEDIUM' | 'BASE' | string;
  postalCode?: string;
  administrativeArea?: string;
  regionCode?: string;
  solarPotential?: SolarPotential;
}

export interface SolarNonCoverageResponse {
  covered: false;
  status?: string;
  message?: string;
}

export type SolarBuildingInsightsResponse =
  | SolarCoveredResponse
  | SolarNonCoverageResponse;

export interface DomainState<T> {
  loading: boolean;
  data: T | null;
  error: string | null;
}

export interface PlaceSearchResult {
  places?: Array<{
    id?: string;
    displayName?: {
      text?: string;
      languageCode?: string;
    };
    formattedAddress?: string;
    location?: {
      latitude: number;
      longitude: number;
    };
  }>;
}
