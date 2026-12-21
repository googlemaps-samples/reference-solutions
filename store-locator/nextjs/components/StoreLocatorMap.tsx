'use client';

import { useEffect, useRef } from 'react';
import { useMapsLibrary, type LibraryName } from '@googlemaps/react';
import {
  MarkerClusterer,
  SuperClusterAlgorithm,
  type ClusterStats,
} from '@googlemaps/markerclusterer';
import {
  BRANCH_TYPE_META,
  INITIAL_ZOOM,
  NYC_CENTER,
  formatDistance,
  formatDuration,
} from '@/lib/branch-classifier';
import type {
  ActiveRoute,
  AutocompletePredictionItem,
  BranchLocation,
  OriginLocation,
  RawPlaceResult,
  RouteMetrics,
  TravelMode,
} from '@/lib/types';

export const MAP_LIBRARIES: LibraryName[] = [
  'core',
  'maps',
  'marker',
  'places',
  'routes',
  'geocoding',
  'geometry',
];

const ATTRIBUTION_IDS = ['gmp_git_agentsamples_v1.0.0'];
const INITIAL_CENTER = { lat: NYC_CENTER.lat, lng: NYC_CENTER.lng };
const MAP_STYLE: React.CSSProperties = {
  width: '100%',
  height: '100%',
  display: 'block',
};

const JS_TRAVEL_MODE: Record<TravelMode, google.maps.TravelModeString> = {
  DRIVE: 'DRIVING',
  WALK: 'WALKING',
  TRANSIT: 'TRANSIT',
};

export interface ClientMapsSdkBridge {
  searchPlacesByText: (textQuery: string) => Promise<RawPlaceResult[]>;
  fetchAutocomplete: (
    input: string,
    sessionToken: google.maps.places.AutocompleteSessionToken | null,
  ) => Promise<{
    suggestions: AutocompletePredictionItem[];
    resolvePrediction: (placeId: string) => Promise<OriginLocation | null>;
  }>;
  geocodeAddress: (address: string) => Promise<OriginLocation | null>;
  computeMatrixFallback: (
    origin: { lat: number; lng: number },
    destinations: BranchLocation[],
    travelMode: TravelMode,
  ) => Promise<Record<string, RouteMetrics>>;
  computeRouteFallback: (
    origin: { lat: number; lng: number },
    branch: BranchLocation,
    travelMode: TravelMode,
  ) => Promise<ActiveRoute | null>;
  createSessionToken: () => google.maps.places.AutocompleteSessionToken;
}

interface StoreLocatorMapProps {
  branches: BranchLocation[];
  origin: OriginLocation;
  selectedBranchId: string | null;
  fastestBranchId: string | null;
  metricsByBranchId: Record<string, RouteMetrics>;
  activeRoute: ActiveRoute | null;
  routeFitTrigger: number;
  onSelectBranch: (branchId: string) => void;
  onSdkReady: (bridge: ClientMapsSdkBridge) => void;
}

function createPinSvg(branchType: BranchLocation['branchType']): SVGSVGElement {
  const svgNs = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNs, 'svg');
  svg.setAttribute('width', '12');
  svg.setAttribute('height', '12');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2.5');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');

  const path = document.createElementNS(svgNs, 'path');
  if (branchType === 'flagship') {
    path.setAttribute(
      'd',
      'M3 9l1-5h16l1 5M4 9v11h16V9M9 20v-6h6v6',
    );
  } else if (branchType === 'kiosk') {
    path.setAttribute(
      'd',
      'M17 8h1a4 4 0 1 1 0 8h-1M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z',
    );
  } else {
    path.setAttribute(
      'd',
      'M2 6h20v12H2zM6 12h.01M18 12h.01M12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
    );
  }
  svg.appendChild(path);
  return svg;
}

function buildBranchPinElement(
  branch: BranchLocation,
  isSelected: boolean,
  isFastest: boolean,
): HTMLElement {
  const wrapper = document.createElement('div');
  const classes = ['branch-pin', `branch-pin--${branch.branchType}`];
  if (isSelected) classes.push('branch-pin--selected');
  if (isFastest) classes.push('branch-pin--fastest');
  wrapper.className = classes.join(' ');
  wrapper.setAttribute('data-branch-id', branch.id);

  wrapper.appendChild(createPinSvg(branch.branchType));

  const label = document.createElement('span');
  label.textContent = BRANCH_TYPE_META[branch.branchType].shortLabel;
  wrapper.appendChild(label);

  if (isFastest) {
    const pill = document.createElement('span');
    pill.className = 'branch-pin-fastest-pill';
    pill.textContent = 'FASTEST';
    wrapper.appendChild(pill);
  }

  return wrapper;
}

function buildOriginPinElement(originName: string): HTMLElement {
  const el = document.createElement('div');
  el.className = 'origin-pin';
  el.title = originName;

  const dot = document.createElement('span');
  dot.className = 'origin-pin-dot';
  el.appendChild(dot);

  const text = document.createElement('span');
  text.textContent = 'Origin';
  el.appendChild(text);

  return el;
}

function buildInfoWindowContent(
  branch: BranchLocation,
  metrics?: RouteMetrics,
  isFastest?: boolean,
): HTMLElement {
  const container = document.createElement('div');
  container.className = 'map-infowindow';

  const typeEl = document.createElement('div');
  typeEl.className = 'map-infowindow-type';
  typeEl.textContent = isFastest
    ? `${BRANCH_TYPE_META[branch.branchType].label} • Fastest Nearby`
    : BRANCH_TYPE_META[branch.branchType].label;
  container.appendChild(typeEl);

  const titleEl = document.createElement('div');
  titleEl.className = 'map-infowindow-title';
  titleEl.textContent = branch.name;
  container.appendChild(titleEl);

  const addrEl = document.createElement('div');
  addrEl.className = 'map-infowindow-address';
  addrEl.textContent = branch.address;
  container.appendChild(addrEl);

  if (metrics && metrics.condition === 'ROUTE_EXISTS') {
    const metaEl = document.createElement('div');
    metaEl.className = 'map-infowindow-meta';
    metaEl.textContent = `${metrics.durationText} • ${metrics.distanceText}`;
    container.appendChild(metaEl);
  }

  if (branch.todayHoursText) {
    const hoursEl = document.createElement('div');
    hoursEl.className = 'map-infowindow-hours';
    hoursEl.textContent = branch.todayHoursText;
    container.appendChild(hoursEl);
  }

  return container;
}

export function StoreLocatorMap({
  branches,
  origin,
  selectedBranchId,
  fastestBranchId,
  metricsByBranchId,
  activeRoute,
  routeFitTrigger,
  onSelectBranch,
  onSdkReady,
}: StoreLocatorMapProps) {
  const coreLib = useMapsLibrary('core');
  const mapsLib = useMapsLibrary('maps');
  const markerLib = useMapsLibrary('marker');
  const placesLib = useMapsLibrary('places');
  const routesLib = useMapsLibrary('routes');
  const geocodingLib = useMapsLibrary('geocoding');
  const geometryLib = useMapsLibrary('geometry');

  const mapElementRef = useRef<google.maps.MapElement>(null);
  const clustererRef = useRef<MarkerClusterer | null>(null);
  const branchMarkersRef = useRef<
    Map<string, google.maps.marker.AdvancedMarkerElement>
  >(new Map());
  const originMarkerRef =
    useRef<google.maps.marker.AdvancedMarkerElement | null>(null);
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);

  const onSelectBranchRef = useRef(onSelectBranch);
  onSelectBranchRef.current = onSelectBranch;

  const onSdkReadyRef = useRef(onSdkReady);
  onSdkReadyRef.current = onSdkReady;

  const predictionCacheRef = useRef<
    Map<string, google.maps.places.PlacePrediction>
  >(new Map());

  // Expose client-side SDK bridge for resilient fallback if BFF key is HTTP-referrer restricted
  useEffect(() => {
    const bridge: ClientMapsSdkBridge = {
      createSessionToken: () => new placesLib.AutocompleteSessionToken(),
      searchPlacesByText: async (textQuery: string) => {
        const { places } = await placesLib.Place.searchByText({
          textQuery,
          fields: [
            'id',
            'displayName',
            'formattedAddress',
            'location',
            'types',
            'primaryType',
            'rating',
            'userRatingCount',
            'regularOpeningHours',
            'businessStatus',
          ],
          locationBias: {
            center: { lat: NYC_CENTER.lat, lng: NYC_CENTER.lng },
            radius: 7500,
          },
          maxResultCount: 15,
          language: 'en',
          region: 'us',
        });

        return places.map((place) => ({
          id: place.id,
          displayName: place.displayName ?? undefined,
          formattedAddress: place.formattedAddress ?? undefined,
          location: place.location
            ? {
                lat: place.location.lat(),
                lng: place.location.lng(),
              }
            : undefined,
          types: place.types ?? [],
          primaryType: place.primaryType ?? undefined,
          rating: typeof place.rating === 'number' ? place.rating : undefined,
          userRatingCount:
            typeof place.userRatingCount === 'number'
              ? place.userRatingCount
              : undefined,
          regularOpeningHours: place.regularOpeningHours
            ? {
                weekdayDescriptions:
                  place.regularOpeningHours.weekdayDescriptions ?? undefined,
              }
            : undefined,
          businessStatus: place.businessStatus ?? undefined,
        }));
      },
      fetchAutocomplete: async (input, sessionToken) => {
        const token = sessionToken ?? new placesLib.AutocompleteSessionToken();
        const { suggestions } =
          await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
            input,
            sessionToken: token,
            includedRegionCodes: ['us'],
            locationBias: {
              center: { lat: NYC_CENTER.lat, lng: NYC_CENTER.lng },
              radius: 25000,
            },
          });

        const mapped: AutocompletePredictionItem[] = [];
        for (const suggestion of suggestions) {
          const pred = suggestion.placePrediction;
          if (!pred) continue;
          predictionCacheRef.current.set(pred.placeId, pred);
          mapped.push({
            placeId: pred.placeId,
            text: pred.text.text,
            mainText: pred.mainText?.text ?? pred.text.text,
            secondaryText: pred.secondaryText?.text ?? '',
          });
        }

        return {
          suggestions: mapped,
          resolvePrediction: async (placeId: string) => {
            const pred = predictionCacheRef.current.get(placeId);
            const place = pred
              ? pred.toPlace()
              : new placesLib.Place({ id: placeId });
            await place.fetchFields({
              fields: ['displayName', 'formattedAddress', 'location'],
            });
            if (!place.location) return null;
            return {
              placeId: place.id,
              name: place.displayName ?? place.formattedAddress ?? 'Selected Origin',
              address: place.formattedAddress ?? '',
              location: {
                lat: place.location.lat(),
                lng: place.location.lng(),
              },
            };
          },
        };
      },
      geocodeAddress: async (address: string) => {
        const geocoder = new geocodingLib.Geocoder();
        const response = await geocoder.geocode({
          address,
          bounds: new coreLib.LatLngBounds(
            { lat: 40.4774, lng: -74.2591 },
            { lat: 40.9176, lng: -73.7004 },
          ),
          region: 'US',
        });
        const first = response.results?.[0];
        if (!first?.geometry?.location) return null;
        return {
          placeId: first.place_id,
          name: first.formatted_address.split(',')[0] ?? first.formatted_address,
          address: first.formatted_address,
          location: {
            lat: first.geometry.location.lat(),
            lng: first.geometry.location.lng(),
          },
        };
      },
      computeMatrixFallback: async (originPt, destinations, travelMode) => {
        const capped = destinations.slice(0, 50);
        const { matrix } = await routesLib.RouteMatrix.computeRouteMatrix({
          origins: [originPt],
          destinations: capped.map((d) => d.location),
          travelMode: JS_TRAVEL_MODE[travelMode],
          fields: ['condition', 'distanceMeters', 'durationMillis', 'localizedValues'],
        });

        const row = matrix.rows?.[0];
        const out: Record<string, RouteMetrics> = {};
        if (!row) return out;

        row.items.forEach((item, idx) => {
          const dest = capped[idx];
          if (!dest) return;
          const ok = item.condition === 'ROUTE_EXISTS';
          const distanceMeters = item.distanceMeters ?? Number.POSITIVE_INFINITY;
          const durationSeconds =
            typeof item.durationMillis === 'number'
              ? Math.round(item.durationMillis / 1000)
              : Number.POSITIVE_INFINITY;

          out[dest.id] = {
            destinationId: dest.id,
            distanceMeters,
            durationSeconds,
            distanceText:
              item.localizedValues?.distance ?? formatDistance(distanceMeters),
            durationText:
              item.localizedValues?.duration ?? formatDuration(durationSeconds),
            condition: ok ? 'ROUTE_EXISTS' : 'ROUTE_NOT_FOUND',
          };
        });
        return out;
      },
      computeRouteFallback: async (originPt, branch, travelMode) => {
        const { routes } = await routesLib.Route.computeRoutes({
          origin: originPt,
          destination: branch.location,
          travelMode: JS_TRAVEL_MODE[travelMode],
          fields: [
            'path',
            'distanceMeters',
            'durationMillis',
            'localizedValues',
          ],
          ...(travelMode === 'DRIVE'
            ? { routingPreference: 'TRAFFIC_AWARE' as const }
            : {}),
        });
        const route = routes?.[0];
        if (!route) return null;

        const distanceMeters = route.distanceMeters ?? 0;
        const durationSeconds =
          typeof route.durationMillis === 'number'
            ? Math.round(route.durationMillis / 1000)
            : 0;

        return {
          branchId: branch.id,
          travelMode,
          distanceMeters,
          durationSeconds,
          distanceText:
            route.localizedValues?.distance ?? formatDistance(distanceMeters),
          durationText:
            route.localizedValues?.duration ?? formatDuration(durationSeconds),
          path: (route.path ?? []).map((p) => ({ lat: p.lat, lng: p.lng })),
        };
      },
    };

    onSdkReadyRef.current(bridge);
  }, [coreLib, geocodingLib, placesLib, routesLib]);

  // Synchronize branch markers + MarkerClusterer
  useEffect(() => {
    const innerMap = mapElementRef.current?.innerMap;
    if (!innerMap) return;

    if (clustererRef.current) {
      clustererRef.current.clearMarkers(true);
    }
    branchMarkersRef.current.forEach((marker) => {
      marker.map = null;
    });
    branchMarkersRef.current.clear();

    const newMarkers: google.maps.marker.AdvancedMarkerElement[] = [];

    for (const branch of branches) {
      const isSelected = branch.id === selectedBranchId;
      const isFastest = branch.id === fastestBranchId;
      const pinContent = buildBranchPinElement(branch, isSelected, isFastest);

      const marker = new markerLib.AdvancedMarkerElement({
        position: branch.location,
        content: pinContent,
        title: branch.name,
        gmpClickable: true,
        zIndex: isSelected ? 900 : isFastest ? 800 : 100,
      });

      marker.addEventListener('gmp-click', () => {
        onSelectBranchRef.current(branch.id);
      });

      branchMarkersRef.current.set(branch.id, marker);
      newMarkers.push(marker);
    }

    if (!clustererRef.current) {
      const renderer = {
        render: (
          {
            count,
            position,
          }: { count: number; position: google.maps.LatLng },
          stats: ClusterStats,
        ) => {
          const isLarge = count > Math.max(8, stats.clusters.markers.mean);
          const el = document.createElement('div');
          el.className = isLarge
            ? 'cluster-badge cluster-badge--large'
            : 'cluster-badge cluster-badge--small';
          el.setAttribute('aria-label', `${count} NYC branches in cluster`);
          const countSpan = document.createElement('span');
          countSpan.textContent = String(count);
          el.appendChild(countSpan);

          return new markerLib.AdvancedMarkerElement({
            position,
            content: el,
            zIndex: 1000 + count,
          });
        },
      };

      clustererRef.current = new MarkerClusterer({
        map: innerMap,
        markers: newMarkers,
        algorithm: new SuperClusterAlgorithm({ radius: 70, maxZoom: 14 }),
        renderer,
      });
    } else {
      clustererRef.current.addMarkers(newMarkers, false);
    }
  }, [branches, fastestBranchId, markerLib, selectedBranchId]);

  // Synchronize origin AdvancedMarkerElement
  useEffect(() => {
    const innerMap = mapElementRef.current?.innerMap;
    if (!innerMap) return;

    if (!originMarkerRef.current) {
      originMarkerRef.current = new markerLib.AdvancedMarkerElement({
        map: innerMap,
        position: origin.location,
        content: buildOriginPinElement(origin.name),
        title: `Origin: ${origin.name}`,
        zIndex: 950,
      });
    } else {
      originMarkerRef.current.position = origin.location;
      originMarkerRef.current.content = buildOriginPinElement(origin.name);
      originMarkerRef.current.title = `Origin: ${origin.name}`;
      originMarkerRef.current.map = innerMap;
    }
  }, [markerLib, origin.location.lat, origin.location.lng, origin.name]);

  // Draw active route polyline and fit bounds when requested
  useEffect(() => {
    const innerMap = mapElementRef.current?.innerMap;
    if (!innerMap) return;

    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];

    if (!activeRoute) return;

    let path: Array<google.maps.LatLng | google.maps.LatLngLiteral> = [];
    if (activeRoute.encodedPolyline) {
      path = geometryLib.encoding.decodePath(activeRoute.encodedPolyline);
    } else if (activeRoute.path && activeRoute.path.length > 0) {
      path = activeRoute.path;
    }

    if (path.length === 0) return;

    const casing = new mapsLib.Polyline({
      path,
      map: innerMap,
      strokeColor: '#ffffff',
      strokeOpacity: 0.85,
      strokeWeight: 8,
      zIndex: 49,
    });

    const stroke = new mapsLib.Polyline({
      path,
      map: innerMap,
      strokeColor: '#1d4ed8',
      strokeOpacity: 0.94,
      strokeWeight: 5,
      zIndex: 50,
    });

    polylinesRef.current = [casing, stroke];

    if (routeFitTrigger > 0) {
      const bounds = new coreLib.LatLngBounds();
      bounds.extend(origin.location);
      for (const pt of path) {
        bounds.extend(pt);
      }
      innerMap.fitBounds(bounds, { top: 64, right: 64, bottom: 64, left: 64 });
    }
  }, [
    activeRoute,
    coreLib,
    geometryLib,
    mapsLib,
    origin.location.lat,
    origin.location.lng,
    routeFitTrigger,
  ]);

  // Update InfoWindow for selected branch
  useEffect(() => {
    const innerMap = mapElementRef.current?.innerMap;
    if (!innerMap) return;

    if (!infoWindowRef.current) {
      infoWindowRef.current = new mapsLib.InfoWindow({
        disableAutoPan: true,
      });
    }
    const infoWindow = infoWindowRef.current;

    const selectedBranch = branches.find((b) => b.id === selectedBranchId);
    if (!selectedBranch) {
      infoWindow.close();
      return;
    }

    const metrics = metricsByBranchId[selectedBranch.id];
    const content = buildInfoWindowContent(
      selectedBranch,
      metrics,
      selectedBranch.id === fastestBranchId,
    );
    infoWindow.setContent(content);

    const marker = branchMarkersRef.current.get(selectedBranch.id);
    if (marker && marker.map) {
      infoWindow.open({ anchor: marker, map: innerMap });
    } else {
      infoWindow.setPosition(selectedBranch.location);
      infoWindow.open({ map: innerMap });
    }
  }, [
    branches,
    fastestBranchId,
    mapsLib,
    metricsByBranchId,
    selectedBranchId,
  ]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clustererRef.current?.clearMarkers(true);
      clustererRef.current?.setMap(null);
      branchMarkersRef.current.forEach((m) => {
        m.map = null;
      });
      branchMarkersRef.current.clear();
      if (originMarkerRef.current) {
        originMarkerRef.current.map = null;
      }
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      infoWindowRef.current?.close();
    };
  }, []);

  return (
    <gmp-map
      ref={mapElementRef}
      mapId="DEMO_MAP_ID"
      center={INITIAL_CENTER}
      zoom={INITIAL_ZOOM}
      internalUsageAttributionIds={ATTRIBUTION_IDS}
      style={MAP_STYLE}
    />
  );
}
