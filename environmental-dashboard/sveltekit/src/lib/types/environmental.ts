export type UnitsSystem = 'IMPERIAL' | 'METRIC';
export type BaseMapType = 'roadmap' | 'hybrid';

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface SelectedLocation {
  name: string;
  formattedAddress: string;
  lat: number;
  lng: number;
  placeId?: string;
  source: 'seed' | 'autocomplete' | 'map-click';
}

export interface WeatherTemperature {
  degrees: number;
  unit: 'CELSIUS' | 'FAHRENHEIT' | string;
}

export interface WeatherCondition {
  iconBaseUri?: string;
  description?: {
    text?: string;
    languageCode?: string;
  };
  type?: string;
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

export interface WeatherCurrentResponse {
  currentTime?: string;
  timeZone?: { id?: string };
  isDaytime?: boolean;
  weatherCondition?: WeatherCondition;
  temperature?: WeatherTemperature;
  feelsLikeTemperature?: WeatherTemperature;
  relativeHumidity?: number;
  uvIndex?: number;
  wind?: WeatherWind;
  precipitation?: WeatherPrecipitation;
  cloudCover?: number;
}

export interface ForecastDayPart {
  weatherCondition?: WeatherCondition;
  precipitation?: WeatherPrecipitation;
  wind?: WeatherWind;
  relativeHumidity?: number;
  uvIndex?: number;
  thunderstormProbability?: number;
  cloudCover?: number;
}

export interface ForecastDay {
  displayDate?: {
    year: number;
    month: number;
    day: number;
  };
  daytimeForecast?: ForecastDayPart;
  nighttimeForecast?: ForecastDayPart;
  maxTemperature?: WeatherTemperature;
  minTemperature?: WeatherTemperature;
  feelsLikeMaxTemperature?: WeatherTemperature;
  feelsLikeMinTemperature?: WeatherTemperature;
}

export interface WeatherForecastResponse {
  forecastDays?: ForecastDay[];
  timeZone?: { id?: string };
}

export interface AirQualityColor {
  red?: number;
  green?: number;
  blue?: number;
  alpha?: number;
}

export interface AirQualityIndex {
  code: string;
  displayName: string;
  aqi?: number;
  aqiDisplay?: string;
  color?: AirQualityColor;
  category?: string;
  dominantPollutant?: string;
}

export interface AirQualityPollutant {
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

export interface AirQualityResponse {
  dateTime?: string;
  regionCode?: string;
  indexes?: AirQualityIndex[];
  pollutants?: AirQualityPollutant[];
  healthRecommendations?: Record<string, string>;
}

export interface PollenIndexInfo {
  code?: string;
  displayName?: string;
  value?: number;
  category?: string;
  indexDescription?: string;
  color?: {
    red?: number;
    green?: number;
    blue?: number;
  };
}

export interface PollenTypeInfo {
  code: 'TREE' | 'GRASS' | 'WEED' | string;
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
    specialColors?: string;
    specialShapes?: string;
    crossReaction?: string;
    picture?: string;
    pictureCloseup?: string;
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
    groundAreaMeters2?: number;
    sunshineQuantiles?: number[];
  };
  solarPanelConfigs?: Array<{
    panelsCount: number;
    yearlyEnergyDcKwh: number;
  }>;
}

export interface SolarBuildingInsightsResponse {
  covered?: boolean;
  statusCode?: number;
  error?: string;
  message?: string;
  name?: string;
  center?: SolarLatLng;
  boundingBox?: {
    sw: SolarLatLng;
    ne: SolarLatLng;
  };
  imageryDate?: {
    year: number;
    month: number;
    day: number;
  };
  imageryQuality?: string;
  postalCode?: string;
  administrativeArea?: string;
  regionCode?: string;
  solarPotential?: SolarPotential;
}

export interface PlacesSearchTextResponse {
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
