import { Injectable, inject } from '@angular/core';
import {
  AddressValidationSummary,
  CHICAGO_DELIVERY_ZONE_PATH,
  CourierStage,
  GMP_ATTRIBUTION_ID,
  KITCHEN_HUB,
  RouteComputationResult,
  toLatLngLiteral,
} from '../models/delivery.models';
import { MapsLoaderService } from './maps-loader.service';

@Injectable({ providedIn: 'root' })
export class DeliveryTrackingService {
  private readonly mapsLoader = inject(MapsLoaderService);

  async validateAddress(addressLine: string): Promise<AddressValidationSummary> {
    const { AddressValidation } = (await google.maps.importLibrary(
      'addressValidation',
    )) as google.maps.AddressValidationLibrary;

    const response = await AddressValidation.fetchAddressValidation({
      address: {
        regionCode: 'US',
        languageCode: 'en',
        addressLines: [addressLine],
      },
      uspsCASSEnabled: true,
      internalUsageAttributionIds: [GMP_ATTRIBUTION_ID],
    });

    const verdict = response.verdict;
    const geocode = response.geocode;
    const metadata = response.metadata;
    const usps = response.uspsData;

    const validationGranularity = verdict?.validationGranularity ?? 'OTHER';
    const geocodeGranularity = verdict?.geocodeGranularity ?? 'OTHER';

    let propertyType: AddressValidationSummary['propertyType'] = 'Standard';
    if (metadata?.poBox) {
      propertyType = 'PO Box';
    } else if (metadata?.business) {
      propertyType = 'Commercial / Business';
    } else if (metadata?.residential) {
      propertyType = 'Residential';
    }

    const isDeliverableGranularity =
      validationGranularity === 'PREMISE' ||
      validationGranularity === 'SUB_PREMISE' ||
      validationGranularity === 'PREMISE_PROXIMITY';

    return {
      inputAddress: addressLine,
      formattedAddress: response.address?.formattedAddress || addressLine,
      location: geocode?.location ? toLatLngLiteral(geocode.location) : null,
      placeId: geocode?.placeId ?? null,
      plusCode: geocode?.plusCode?.compoundCode ?? geocode?.plusCode?.globalCode ?? null,
      validationGranularity,
      geocodeGranularity,
      addressComplete: Boolean(verdict?.addressComplete),
      hasUnconfirmedComponents: Boolean(verdict?.hasUnconfirmedComponents),
      hasInferredComponents: Boolean(verdict?.hasInferredComponents),
      hasReplacedComponents: Boolean(verdict?.hasReplacedComponents),
      propertyType,
      uspsDpvConfirmation: usps?.dpvConfirmation ?? null,
      uspsCarrierRoute: usps?.carrierRoute ?? null,
      isDeliverableGranularity,
    };
  }

  async isInsideDeliveryZone(point: google.maps.LatLngLiteral): Promise<boolean> {
    const { poly } = (await google.maps.importLibrary('geometry')) as google.maps.GeometryLibrary;
    const zonePolygon = new google.maps.Polygon({
      paths: CHICAGO_DELIVERY_ZONE_PATH,
    });
    return poly.containsLocation(point, zonePolygon);
  }

  async computeRoute(destination: google.maps.LatLngLiteral): Promise<RouteComputationResult> {
    const [{ Route }, { encoding }] = await Promise.all([
      google.maps.importLibrary('routes') as Promise<google.maps.RoutesLibrary>,
      google.maps.importLibrary('geometry') as Promise<google.maps.GeometryLibrary>,
    ]);

    const { routes } = await Route.computeRoutes({
      origin: KITCHEN_HUB.location,
      destination,
      travelMode: 'DRIVING',
      routingPreference: 'TRAFFIC_AWARE',
      fields: ['path', 'distanceMeters', 'durationMillis', 'localizedValues', 'legs'],
      internalUsageAttributionIds: [GMP_ATTRIBUTION_ID],
    });

    const route = routes?.[0];
    if (!route) {
      throw new Error('Routes API returned no driving route for this destination.');
    }

    const path = (route.path ?? []).map(toLatLngLiteral);
    const sampledPath = this.downsamplePath(path, 85);
    const encodedPath =
      sampledPath.length >= 2
        ? encoding.encodePath(sampledPath.map((pt) => new google.maps.LatLng(pt.lat, pt.lng)))
        : '';

    const distanceMeters = route.distanceMeters ?? 0;
    const distanceKm = Math.round((distanceMeters / 1000) * 100) / 100;
    const durationMillis = route.durationMillis ?? 0;
    const etaMinutes = Math.max(1, Math.round(durationMillis / 60000));
    const steps = route.legs?.[0]?.steps ?? [];

    return {
      distanceMeters,
      distanceKm,
      durationMillis,
      etaMinutes,
      localizedDistance: route.localizedValues?.distance || `${distanceKm.toFixed(1)} km`,
      localizedDuration: route.localizedValues?.duration || `${etaMinutes} min`,
      path,
      encodedPath,
      stepsCount: steps.length,
      firstStepInstruction: steps[0]?.instructions ?? null,
    };
  }

  buildStaticReceiptMapUrl(
    destination: google.maps.LatLngLiteral,
    encodedPath: string,
  ): string {
    const apiKey = this.mapsLoader.getApiKey();
    if (!apiKey) {
      return '';
    }

    const params = new URLSearchParams();
    params.set('size', '600x260');
    params.set('scale', '2');
    params.set('maptype', 'roadmap');
    params.append(
      'markers',
      `size:mid|color:0x111827|label:K|${KITCHEN_HUB.location.lat.toFixed(6)},${KITCHEN_HUB.location.lng.toFixed(6)}`,
    );
    params.append(
      'markers',
      `size:mid|color:0x0f766e|label:D|${destination.lat.toFixed(6)},${destination.lng.toFixed(6)}`,
    );

    if (encodedPath) {
      params.append('path', `weight:4|color:0x0f766eff|enc:${encodedPath}`);
    } else {
      params.append(
        'path',
        `weight:4|color:0x0f766eff|${KITCHEN_HUB.location.lat.toFixed(6)},${KITCHEN_HUB.location.lng.toFixed(6)}|${destination.lat.toFixed(6)},${destination.lng.toFixed(6)}`,
      );
    }

    params.set('key', apiKey);
    return `https://maps.googleapis.com/maps/api/staticmap?${params.toString()}`;
  }

  computeCumulativeDistances(path: google.maps.LatLngLiteral[]): number[] {
    if (path.length === 0) {
      return [];
    }
    const distances = [0];
    let total = 0;
    for (let i = 1; i < path.length; i++) {
      const prev = path[i - 1];
      const curr = path[i];
      const dLat = curr.lat - prev.lat;
      const dLng = (curr.lng - prev.lng) * Math.cos(((prev.lat + curr.lat) * Math.PI) / 360);
      total += Math.hypot(dLat, dLng);
      distances.push(total);
    }
    return distances;
  }

  interpolateAlongPath(
    path: google.maps.LatLngLiteral[],
    cumulativeDistances: number[],
    progress: number,
  ): { position: google.maps.LatLngLiteral; traversedPath: google.maps.LatLngLiteral[] } {
    if (path.length === 0) {
      return { position: KITCHEN_HUB.location, traversedPath: [] };
    }
    if (path.length === 1 || progress <= 0) {
      return { position: path[0], traversedPath: [path[0]] };
    }
    if (progress >= 1) {
      return { position: path[path.length - 1], traversedPath: [...path] };
    }

    const total = cumulativeDistances[cumulativeDistances.length - 1];
    if (total <= 0) {
      return { position: path[0], traversedPath: [path[0]] };
    }

    const target = total * progress;
    let segIdx = 0;
    while (segIdx < cumulativeDistances.length - 2 && cumulativeDistances[segIdx + 1] < target) {
      segIdx++;
    }

    const segStart = cumulativeDistances[segIdx];
    const segEnd = cumulativeDistances[segIdx + 1];
    const segLen = segEnd - segStart;
    const t = segLen > 0 ? (target - segStart) / segLen : 0;

    const a = path[segIdx];
    const b = path[segIdx + 1];
    const interpolated: google.maps.LatLngLiteral = {
      lat: a.lat + (b.lat - a.lat) * t,
      lng: a.lng + (b.lng - a.lng) * t,
    };

    const traversedPath = path.slice(0, segIdx + 1);
    traversedPath.push(interpolated);

    return { position: interpolated, traversedPath };
  }

  getCourierStage(progress: number): CourierStage {
    if (progress < 0.08) {
      return 'Preparing at Kitchen';
    }
    if (progress < 0.2) {
      return 'Courier Picked Up';
    }
    if (progress < 0.85) {
      return 'En Route to Drop-off';
    }
    if (progress < 1.0) {
      return 'Arriving Now';
    }
    return 'Delivered';
  }

  private downsamplePath(
    path: google.maps.LatLngLiteral[],
    maxPoints: number,
  ): google.maps.LatLngLiteral[] {
    if (path.length <= maxPoints) {
      return path;
    }
    const result: google.maps.LatLngLiteral[] = [path[0]];
    const step = (path.length - 1) / (maxPoints - 1);
    for (let i = 1; i < maxPoints - 1; i++) {
      result.push(path[Math.round(i * step)]);
    }
    result.push(path[path.length - 1]);
    return result;
  }
}
