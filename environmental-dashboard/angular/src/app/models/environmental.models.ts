export type UnitsSystem = 'IMPERIAL' | 'METRIC';

export interface ActiveLocation {
  name: string;
  formattedAddress: string;
  lat: number;
  lng: number;
  placeId?: string;
  source: 'seed' | 'autocomplete' | 'map-click';
}

export interface WeatherTemperature {
  degrees: number;
  unit: 'CELSIUS' | 'FAHRENHEIT';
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
  timeZone?: {
    id?: string;
  };
  isDaytime?: boolean;
  weatherCondition?: WeatherCondition;
  temperature?: WeatherTemperature;
  feelsLikeTemperature?: WeatherTemperature;
  relativeHumidity?: number;
  uvIndex?: number;
  cloudCover?: number;
  wind?: {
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
  };
  precipitation?: {
    probability?: {
      percent?: number;
      type?: string;
    };
    qpf?: {
      quantity?: number;
      unit?: string;
    };
  };
}

export interface ForecastDayPart {
  weatherCondition?: WeatherCondition;
  relativeHumidity?: number;
  uvIndex?: number;
  precipitation?: {
    probability?: {
      percent?: number;
      type?: string;
    };
    qpf?: {
      quantity?: number;
      unit?: string;
    };
  };
  wind?: {
    speed?: {
      value?: number;
      unit?: string;
    };
  };
}

export interface WeatherForecastDay {
  displayDate?: {
    year: number;
    month: number;
    day: number;
  };
  daytimeForecast?: ForecastDayPart;
  nighttimeForecast?: ForecastDayPart;
  fullDayForecast?: ForecastDayPart;
  maxTemperature?: WeatherTemperature;
  minTemperature?: WeatherTemperature;
}

export interface WeatherForecastResponse {
  forecastDays?: WeatherForecastDay[];
  timeZone?: {
    id?: string;
  };
}

export interface AirQualityColor {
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
  color?: AirQualityColor;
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

export interface AirQualityResponse {
  dateTime?: string;
  regionCode?: string;
  indexes?: AirQualityIndex[];
  pollutants?: AirQualityPollutant[];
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
  color?: AirQualityColor;
}

export interface PollenTypeInfo {
  code: 'TREE' | 'GRASS' | 'WEED' | string;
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
  available?: boolean;
  upstreamStatus?: number;
  status?: string;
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
  imageryQuality?: 'HIGH' | 'MEDIUM' | 'BASE' | string;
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
    location?: SolarLatLng;
  }>;
}
