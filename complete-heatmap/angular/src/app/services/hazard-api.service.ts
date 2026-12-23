import { Injectable, inject } from '@angular/core';
import { ATTRIBUTION_ID } from '../data/miami-hazard-seed';
import {
  EmergencyShelter,
  EvacuationRouteSummary,
  FloodZone,
  WeatherReadout,
} from '../models/hazard.models';
import { GmpLoaderService } from './gmp-loader.service';

interface WeatherApiResponse {
  weatherCondition?: {
    description?: { text?: string };
    type?: string;
  };
  temperature?: { degrees?: number };
  relativeHumidity?: number;
  thunderstormProbability?: number;
  precipitation?: {
    probability?: { percent?: number };
    qpf?: { quantity?: number };
  };
  wind?: {
    speed?: { value?: number };
    gust?: { value?: number };
    direction?: { cardinal?: string };
  };
}

export interface LocationEnrichment {
  address: string;
  elevationMeters: number | null;
  weather: WeatherReadout;
}

@Injectable({ providedIn: 'root' })
export class HazardApiService {
  private readonly loader = inject(GmpLoaderService);

  async enrichLocation(lat: number, lng: number): Promise<LocationEnrichment> {
    const libs = await this.loader.loadAllLibraries();
    const coords = { lat, lng };

    const [geocodeRes, elevationRes, weatherRes] = await Promise.allSettled([
      new libs.geocoding.Geocoder().geocode({ location: coords }),
      new libs.elevation.ElevationService().getElevationForLocations({ locations: [coords] }),
      this.fetchCurrentWeather(lat, lng),
    ]);

    let address = `${lat.toFixed(5)}, ${lng.toFixed(5)} (Miami, FL)`;
    if (geocodeRes.status === 'fulfilled' && geocodeRes.value.results.length > 0) {
      address = geocodeRes.value.results[0].formatted_address;
    }

    let elevationMeters: number | null = null;
    if (elevationRes.status === 'fulfilled' && elevationRes.value.results.length > 0) {
      elevationMeters = Number(elevationRes.value.results[0].elevation.toFixed(2));
    }

    const weather: WeatherReadout =
      weatherRes.status === 'fulfilled'
        ? weatherRes.value
        : {
            conditionText: 'Unavailable',
            conditionType: 'UNKNOWN',
            temperatureF: null,
            windSpeedMph: null,
            windGustMph: null,
            windCardinal: '--',
            precipProbability: null,
            precipQpfInches: null,
            thunderstormProbability: null,
            relativeHumidity: null,
            source: 'unavailable',
            errorMessage: 'Weather lookup unavailable for this key/location.',
          };

    return { address, elevationMeters, weather };
  }

  async fetchCurrentWeather(lat: number, lng: number): Promise<WeatherReadout> {
    const apiKey = this.loader.getApiKey();
    if (!apiKey) {
      return {
        conditionText: 'API key required',
        conditionType: 'UNKNOWN',
        temperatureF: null,
        windSpeedMph: null,
        windGustMph: null,
        windCardinal: '--',
        precipProbability: null,
        precipQpfInches: null,
        thunderstormProbability: null,
        relativeHumidity: null,
        source: 'unavailable',
      };
    }

    const url = new URL('https://weather.googleapis.com/v1/currentConditions:lookup');
    url.searchParams.set('key', apiKey);
    url.searchParams.set('location.latitude', lat.toFixed(6));
    url.searchParams.set('location.longitude', lng.toFixed(6));
    url.searchParams.set('unitsSystem', 'IMPERIAL');

    try {
      const response = await fetch(url.toString());
      if (!response.ok) {
        return {
          conditionText: `Unavailable (${response.status})`,
          conditionType: 'UNKNOWN',
          temperatureF: null,
          windSpeedMph: null,
          windGustMph: null,
          windCardinal: '--',
          precipProbability: null,
          precipQpfInches: null,
          thunderstormProbability: null,
          relativeHumidity: null,
          source: 'unavailable',
          errorMessage: `Weather API returned HTTP ${response.status}`,
        };
      }

      const data = (await response.json()) as WeatherApiResponse;
      return {
        conditionText: data.weatherCondition?.description?.text ?? 'Observed',
        conditionType: data.weatherCondition?.type ?? 'UNKNOWN',
        temperatureF:
          typeof data.temperature?.degrees === 'number' ? data.temperature.degrees : null,
        windSpeedMph:
          typeof data.wind?.speed?.value === 'number' ? data.wind.speed.value : null,
        windGustMph:
          typeof data.wind?.gust?.value === 'number' ? data.wind.gust.value : null,
        windCardinal: this.formatCardinal(data.wind?.direction?.cardinal),
        precipProbability:
          typeof data.precipitation?.probability?.percent === 'number'
            ? data.precipitation.probability.percent
            : null,
        precipQpfInches:
          typeof data.precipitation?.qpf?.quantity === 'number'
            ? data.precipitation.qpf.quantity
            : null,
        thunderstormProbability:
          typeof data.thunderstormProbability === 'number' ? data.thunderstormProbability : null,
        relativeHumidity:
          typeof data.relativeHumidity === 'number' ? data.relativeHumidity : null,
        source: 'live',
      };
    } catch {
      return {
        conditionText: 'Weather offline',
        conditionType: 'UNKNOWN',
        temperatureF: null,
        windSpeedMph: null,
        windGustMph: null,
        windCardinal: '--',
        precipProbability: null,
        precipQpfInches: null,
        thunderstormProbability: null,
        relativeHumidity: null,
        source: 'unavailable',
        errorMessage: 'Unable to reach Weather API.',
      };
    }
  }

  async searchEmergencyShelters(
    query: string,
    center: google.maps.LatLngLiteral
  ): Promise<EmergencyShelter[]> {
    const libs = await this.loader.loadAllLibraries();
    const cleanQuery = query.trim() || 'hospital and community center in Miami, FL';

    const { places } = await libs.places.Place.searchByText({
      textQuery: cleanQuery,
      fields: [
        'id',
        'displayName',
        'formattedAddress',
        'location',
        'types',
        'rating',
        'userRatingCount',
        'businessStatus',
      ],
      locationBias: {
        center,
        radius: 12000,
      },
      maxResultCount: 10,
      language: 'en-US',
      region: 'us',
      internalUsageAttributionIds: [ATTRIBUTION_ID],
    });

    const shelters: EmergencyShelter[] = [];
    for (const place of places) {
      if (!place.location) {
        continue;
      }
      const types = place.types ?? [];
      const name = place.displayName ?? 'Emergency Shelter';
      const isHospital =
        types.includes('hospital') ||
        types.includes('emergency_room') ||
        /hospital|medical|health|clinic/i.test(name);

      shelters.push({
        id: place.id,
        name,
        address: place.formattedAddress ?? 'Miami, FL',
        location: {
          lat: place.location.lat(),
          lng: place.location.lng(),
        },
        types,
        rating: typeof place.rating === 'number' ? place.rating : null,
        userRatingCount:
          typeof place.userRatingCount === 'number' ? place.userRatingCount : null,
        businessStatus: place.businessStatus ?? null,
        category: isHospital ? 'hospital' : 'community_center',
      });
    }

    return shelters;
  }

  async computeEvacuationRoute(
    origin: google.maps.LatLngLiteral,
    originLabel: string,
    shelter: EmergencyShelter,
    floodZones: FloodZone[],
    avoidFlood: boolean
  ): Promise<EvacuationRouteSummary> {
    const libs = await this.loader.loadAllLibraries();
    const polygonObjects = floodZones.map((zone) => ({
      zone,
      polygon: new libs.maps.Polygon({ paths: zone.path }),
    }));

    const destinationPlace = shelter.id
      ? new libs.places.Place({ id: shelter.id })
      : shelter.location;

    const directResult = await this.requestRoute(libs.routes.Route, origin, destinationPlace, []);
    const directPath = this.extractPath(directResult);
    const directIntersections = this.findIntersectingZones(
      directPath,
      polygonObjects,
      libs.geometry
    );

    let chosenRoute = directResult;
    let chosenPath = directPath;
    let chosenIntersections = directIntersections;
    let viaWaypointUsed: google.maps.LatLngLiteral | null = null;
    let bypassedFloodZones = false;

    if (avoidFlood && directIntersections.length > 0) {
      const candidates = this.buildBypassWaypoints(
        origin,
        shelter.location,
        directIntersections,
        polygonObjects,
        libs.geometry
      );

      let bestBypass: {
        route: google.maps.routes.Route;
        path: google.maps.LatLngLiteral[];
        intersections: FloodZone[];
        waypoint: google.maps.LatLngLiteral;
      } | null = null;

      for (const candidate of candidates.slice(0, 4)) {
        try {
          const detourResult = await this.requestRoute(
            libs.routes.Route,
            origin,
            destinationPlace,
            [{ location: candidate, via: true }]
          );
          const detourPath = this.extractPath(detourResult);
          const detourIntersections = this.findIntersectingZones(
            detourPath,
            polygonObjects,
            libs.geometry
          );

          if (detourIntersections.length === 0) {
            const detourDist = detourResult.distanceMeters ?? Number.POSITIVE_INFINITY;
            const bestDist = bestBypass?.route.distanceMeters ?? Number.POSITIVE_INFINITY;
            if (!bestBypass || bestBypass.intersections.length > 0 || detourDist < bestDist) {
              bestBypass = {
                route: detourResult,
                path: detourPath,
                intersections: detourIntersections,
                waypoint: candidate,
              };
            }
          } else if (
            !bestBypass ||
            detourIntersections.length < bestBypass.intersections.length
          ) {
            bestBypass = {
              route: detourResult,
              path: detourPath,
              intersections: detourIntersections,
              waypoint: candidate,
            };
          }
        } catch {
          // Skip invalid candidate waypoint if snapping fails
        }
      }

      if (bestBypass && bestBypass.intersections.length < directIntersections.length) {
        chosenRoute = bestBypass.route;
        chosenPath = bestBypass.path;
        chosenIntersections = bestBypass.intersections;
        viaWaypointUsed = bestBypass.waypoint;
        bypassedFloodZones = bestBypass.intersections.length === 0;
      }
    }

    const distanceMeters = chosenRoute.distanceMeters ?? 0;
    const durationMillis = chosenRoute.durationMillis ?? 0;
    const distanceMiles = (distanceMeters / 1609.344).toFixed(1);
    const distanceKm = (distanceMeters / 1000).toFixed(1);
    const durationMins = Math.max(1, Math.round(durationMillis / 60000));

    return {
      origin,
      originLabel,
      shelter,
      path: chosenPath,
      distanceMeters,
      durationMillis,
      distanceText:
        chosenRoute.localizedValues?.distance ?? `${distanceMiles} mi (${distanceKm} km)`,
      durationText: chosenRoute.localizedValues?.duration ?? `${durationMins} min`,
      avoidFloodEnabled: avoidFlood,
      bypassedFloodZones,
      intersectsFloodZone: chosenIntersections.length > 0,
      intersectingZoneNames: chosenIntersections.map((z) => z.name),
      viaWaypointUsed,
    };
  }

  private async requestRoute(
    RouteClass: typeof google.maps.routes.Route,
    origin: google.maps.LatLngLiteral,
    destination: google.maps.LatLngLiteral | google.maps.places.Place,
    intermediates: google.maps.routes.Waypoint[]
  ): Promise<google.maps.routes.Route> {
    const { routes } = await RouteClass.computeRoutes({
      origin,
      destination,
      intermediates: intermediates.length > 0 ? intermediates : undefined,
      travelMode: 'DRIVING',
      fields: ['path', 'distanceMeters', 'durationMillis', 'localizedValues'],
      internalUsageAttributionIds: [ATTRIBUTION_ID],
    });

    if (!routes || routes.length === 0) {
      throw new Error('No evacuation route could be computed between these locations.');
    }
    return routes[0];
  }

  private extractPath(route: google.maps.routes.Route): google.maps.LatLngLiteral[] {
    if (!route.path) {
      return [];
    }
    return route.path.map((pt) => {
      const maybeFn = pt as unknown as { lat: number | (() => number); lng: number | (() => number) };
      return {
        lat: typeof maybeFn.lat === 'function' ? maybeFn.lat() : maybeFn.lat,
        lng: typeof maybeFn.lng === 'function' ? maybeFn.lng() : maybeFn.lng,
      };
    });
  }

  private findIntersectingZones(
    path: google.maps.LatLngLiteral[],
    polygonObjects: { zone: FloodZone; polygon: google.maps.Polygon }[],
    geometry: google.maps.GeometryLibrary
  ): FloodZone[] {
    if (path.length === 0) {
      return [];
    }

    // Sample path vertices + midpoints to detect segment crossings reliably
    const sampledPoints: google.maps.LatLngLiteral[] = [];
    for (let i = 0; i < path.length; i += 1) {
      const p1 = path[i];
      sampledPoints.push(p1);
      if (i + 1 < path.length) {
        const p2 = path[i + 1];
        sampledPoints.push({
          lat: (p1.lat + p2.lat) / 2,
          lng: (p1.lng + p2.lng) / 2,
        });
      }
    }

    const hitZones: FloodZone[] = [];
    for (const { zone, polygon } of polygonObjects) {
      const hits = sampledPoints.some(
        (pt) =>
          geometry.poly.containsLocation(pt, polygon) ||
          geometry.poly.isLocationOnEdge(pt, polygon, 0.0008)
      );
      if (hits) {
        hitZones.push(zone);
      }
    }
    return hitZones;
  }

  private buildBypassWaypoints(
    origin: google.maps.LatLngLiteral,
    destination: google.maps.LatLngLiteral,
    intersectingZones: FloodZone[],
    allPolygons: { zone: FloodZone; polygon: google.maps.Polygon }[],
    geometry: google.maps.GeometryLibrary
  ): google.maps.LatLngLiteral[] {
    let minLat = Number.POSITIVE_INFINITY;
    let maxLat = Number.NEGATIVE_INFINITY;
    let minLng = Number.POSITIVE_INFINITY;
    let maxLng = Number.NEGATIVE_INFINITY;

    for (const zone of intersectingZones) {
      for (const pt of zone.path) {
        minLat = Math.min(minLat, pt.lat);
        maxLat = Math.max(maxLat, pt.lat);
        minLng = Math.min(minLng, pt.lng);
        maxLng = Math.max(maxLng, pt.lng);
      }
    }

    const marginLat = 0.0065;
    const marginLng = 0.0065;
    const midLat = (minLat + maxLat) / 2;
    const midLng = (minLng + maxLng) / 2;

    const rawCandidates: google.maps.LatLngLiteral[] = [
      { lat: midLat, lng: minLng - marginLng }, // West bypass (inland Miami)
      { lat: maxLat + marginLat, lng: minLng - marginLng * 0.6 }, // North-West bypass
      { lat: minLat - marginLat, lng: minLng - marginLng * 0.6 }, // South-West bypass
      { lat: maxLat + marginLat, lng: midLng }, // North bypass
      { lat: minLat - marginLat, lng: midLng }, // South bypass
      { lat: midLat, lng: maxLng + marginLng }, // East bypass
    ];

    const safeCandidates = rawCandidates.filter((pt) =>
      allPolygons.every(
        ({ polygon }) =>
          !geometry.poly.containsLocation(pt, polygon) &&
          !geometry.poly.isLocationOnEdge(pt, polygon, 0.0012)
      )
    );

    const approxDist = (a: google.maps.LatLngLiteral, b: google.maps.LatLngLiteral): number =>
      Math.hypot(a.lat - b.lat, a.lng - b.lng);

    safeCandidates.sort(
      (a, b) =>
        approxDist(origin, a) +
        approxDist(a, destination) -
        (approxDist(origin, b) + approxDist(b, destination))
    );

    return safeCandidates;
  }

  private formatCardinal(cardinal?: string): string {
    if (!cardinal) {
      return '--';
    }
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
}
