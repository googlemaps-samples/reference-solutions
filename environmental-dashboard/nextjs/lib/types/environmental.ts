export type UnitsSystem = 'IMPERIAL' | 'METRIC';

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
  source: 'seed' | 'autocomplete' | 'map-click' | 'reset';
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
  timeZone?: {
    id?: string;
  };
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

export interface WeatherForecastDayPart {
  weatherCondition?: WeatherCondition;
  precipitation?: WeatherPrecipitation;
  wind?: WeatherWind;
  relativeHumidity?: number;
  uvIndex?: number;
  cloudCover?: number;
}

export interface WeatherForecastDay {
  displayDate?: {
    year?: number;
    month?: number;
    day?: number;
  };
  daytimeForecast?: WeatherForecastDayPart;
  nighttimeForecast?: WeatherForecastDayPart;
  maxTemperature?: WeatherTemperature;
  minTemperature?: WeatherTemperature;
}

export interface WeatherForecastResponse {
  forecastDays?: WeatherForecastDay[];
  timeZone?: {
    id?: string;
  };
}

export interface AirQualityIndexItem {
  code?: string;
  displayName?: string;
  aqi?: number;
  aqiDisplay?: string;
  color?: {
    red?: number;
    green?: number;
    blue?: number;
    alpha?: number;
  };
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
  indexes?: AirQualityIndexItem[];
  pollutants?: AirQualityPollutant[];
  healthRecommendations?: AirQualityHealthRecommendations;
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
    specialColors?: string;
    specialShapes?: string;
    crossReaction?: string;
    picture?: string;
    pictureCloseup?: string;
  };
}

export interface PollenDailyInfo {
  date?: {
    year?: number;
    month?: number;
    day?: number;
  };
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

export interface SolarBoundingBox {
  sw: SolarLatLng;
  ne: SolarLatLng;
}

export interface SolarBuildingInsightsResponse {
  name?: string;
  center?: SolarLatLng;
  boundingBox?: SolarBoundingBox;
  imageryDate?: {
    year?: number;
    month?: number;
    day?: number;
  };
  imageryQuality?: 'HIGH' | 'MEDIUM' | 'BASE' | string;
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
      sunshineQuantiles?: number[];
      groundAreaMeters2?: number;
    };
    solarPanelConfigs?: Array<{
      panelsCount?: number;
      yearlyEnergyDcKwh?: number;
    }>;
  };
}

export interface SolarNonCoverageResponse {
  coverage: false;
  reason: string;
  message: string;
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
