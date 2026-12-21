import {
  MarkerClusterer,
  SuperClusterAlgorithm,
  type ClusterStats,
} from '@googlemaps/markerclusterer';
import { useMapsLibrary } from '@googlemaps/react';
import { useEffect, useRef, useState } from 'react';
import type {
  ActiveRouteInfo,
  BranchLocation,
  BranchType,
  OriginLocation,
  RouteMetrics,
} from '../types/locator';
import {
  BRANCH_TYPE_META,
  INITIAL_MAP_CENTER,
  INITIAL_MAP_ZOOM,
  SERVICE_TAG_META,
} from '../types/locator';

const ATTRIBUTION_IDS = ['gmp_git_agentsamples_v1.0.0'];

interface StoreMapProps {
  origin: OriginLocation;
  branches: BranchLocation[];
  metricsById: Record<string, RouteMetrics>;
  selectedBranchId: string | null;
  fastestBranchId: string | null;
  activeRoute: ActiveRouteInfo | null;
  onSelectBranch: (branchId: string) => void;
}

function createSvgIcon(branchType: BranchType): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', '14');
  svg.setAttribute('height', '14');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2.25');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  if (branchType === 'flagship') {
    const p1 = document.createElementNS(ns, 'path');
    p1.setAttribute('d', 'M3 9l2-5h14l2 5');
    const p2 = document.createElementNS(ns, 'path');
    p2.setAttribute('d', 'M5 9v11h14V9');
    const p3 = document.createElementNS(ns, 'path');
    p3.setAttribute('d', 'M9 20v-6h6v6');
    svg.append(p1, p2, p3);
  } else if (branchType === 'kiosk') {
    const p1 = document.createElementNS(ns, 'path');
    p1.setAttribute('d', 'M17 8h1a4 4 0 1 1 0 8h-1');
    const p2 = document.createElementNS(ns, 'path');
    p2.setAttribute('d', 'M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z');
    svg.append(p1, p2);
  } else {
    const rect = document.createElementNS(ns, 'rect');
    rect.setAttribute('x', '2');
    rect.setAttribute('y', '5');
    rect.setAttribute('width', '20');
    rect.setAttribute('height', '14');
    rect.setAttribute('rx', '2');
    const line = document.createElementNS(ns, 'line');
    line.setAttribute('x1', '2');
    line.setAttribute('y1', '10');
    line.setAttribute('x2', '22');
    line.setAttribute('y2', '10');
    svg.append(rect, line);
  }

  return svg;
}

function createBranchPinElement(
  branch: BranchLocation,
  isSelected: boolean,
  isFastest: boolean,
): HTMLDivElement {
  const meta = BRANCH_TYPE_META[branch.branchType];
  const wrapper = document.createElement('div');
  wrapper.className = `gmp-branch-pin type-${branch.branchType}${
    isSelected ? ' is-selected' : ''
  }${isFastest ? ' is-fastest' : ''}`;
  wrapper.style.setProperty('--pin-color', meta.color);

  const badge = document.createElement('div');
  badge.className = 'gmp-branch-pin-badge';
  badge.appendChild(createSvgIcon(branch.branchType));

  const label = document.createElement('span');
  label.className = 'gmp-branch-pin-label';
  label.textContent = meta.shortLabel;
  badge.appendChild(label);

  const tip = document.createElement('div');
  tip.className = 'gmp-branch-pin-tip';

  wrapper.append(badge, tip);
  return wrapper;
}

function createOriginPinElement(originName: string): HTMLDivElement {
  const wrapper = document.createElement('div');
  wrapper.className = 'gmp-origin-pin';
  wrapper.title = `Starting Location: ${originName}`;

  const pulse = document.createElement('span');
  pulse.className = 'gmp-origin-pulse';

  const core = document.createElement('span');
  core.className = 'gmp-origin-core';
  core.textContent = 'YOU';

  wrapper.append(pulse, core);
  return wrapper;
}

function buildInfoWindowContent(
  branch: BranchLocation,
  metrics: RouteMetrics | undefined,
  isFastest: boolean,
): HTMLDivElement {
  const meta = BRANCH_TYPE_META[branch.branchType];
  const root = document.createElement('div');
  root.className = 'map-infowindow';

  const header = document.createElement('div');
  header.className = 'map-infowindow-header';

  const typeSpan = document.createElement('span');
  typeSpan.className = 'map-infowindow-type';
  typeSpan.style.color = meta.color;
  typeSpan.style.backgroundColor = meta.bgTint;
  typeSpan.textContent = meta.label;
  header.appendChild(typeSpan);

  if (isFastest) {
    const fastSpan = document.createElement('span');
    fastSpan.className = 'map-infowindow-fastest';
    fastSpan.textContent = 'Fastest Nearby';
    header.appendChild(fastSpan);
  }

  const title = document.createElement('h4');
  title.className = 'map-infowindow-title';
  title.textContent = branch.name;

  const addr = document.createElement('p');
  addr.className = 'map-infowindow-address';
  addr.textContent = branch.address;

  root.append(header, title, addr);

  if (metrics) {
    const routeRow = document.createElement('div');
    routeRow.className = 'map-infowindow-metrics';
    routeRow.textContent = `ETA: ${metrics.durationText} · ${metrics.distanceText}`;
    root.appendChild(routeRow);
  }

  if (branch.rating !== null) {
    const ratingRow = document.createElement('div');
    ratingRow.className = 'map-infowindow-rating';
    ratingRow.textContent = `Rating: ${branch.rating.toFixed(1)} ★${
      branch.userRatingCount !== null
        ? ` (${branch.userRatingCount.toLocaleString()} reviews)`
        : ''
    }`;
    root.appendChild(ratingRow);
  }

  if (branch.weekdayDescriptions.length > 0) {
    const jsDay = new Date().getDay();
    const placesIdx = jsDay === 0 ? 6 : jsDay - 1;
    const todayText =
      branch.weekdayDescriptions[placesIdx] ?? branch.weekdayDescriptions[0];
    if (todayText) {
      const hoursEl = document.createElement('div');
      hoursEl.className = 'map-infowindow-hours';
      hoursEl.textContent = todayText;
      root.appendChild(hoursEl);
    }
  }

  const tagsRow = document.createElement('div');
  tagsRow.className = 'map-infowindow-tags';
  for (const tag of branch.services) {
    const pill = document.createElement('span');
    pill.className = 'map-infowindow-tag';
    pill.textContent = SERVICE_TAG_META[tag].label;
    tagsRow.appendChild(pill);
  }
  root.appendChild(tagsRow);

  return root;
}

export function StoreMap({
  origin,
  branches,
  metricsById,
  selectedBranchId,
  fastestBranchId,
  activeRoute,
  onSelectBranch,
}: StoreMapProps) {
  const { InfoWindow } = useMapsLibrary('maps');
  const { AdvancedMarkerElement } = useMapsLibrary('marker');
  const { LatLngBounds } = useMapsLibrary('core');

  const mapRef = useRef<google.maps.MapElement>(null);
  const [innerMap, setInnerMap] = useState<google.maps.Map | null>(null);
  const [currentZoom, setCurrentZoom] = useState<number>(INITIAL_MAP_ZOOM);

  const onSelectBranchRef = useRef(onSelectBranch);
  onSelectBranchRef.current = onSelectBranch;

  const clustererRef = useRef<MarkerClusterer | null>(null);
  const markersByIdRef = useRef<
    Map<
      string,
      {
        marker: google.maps.marker.AdvancedMarkerElement;
        pinEl: HTMLDivElement;
        branch: BranchLocation;
      }
    >
  >(new Map());
  const originMarkerRef =
    useRef<google.maps.marker.AdvancedMarkerElement | null>(null);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const activePolylinesRef = useRef<google.maps.Polyline[]>([]);
  const prevOriginKeyRef = useRef<string>(
    `${origin.location.lat},${origin.location.lng}`,
  );

  // Obtain innerMap cleanly once <gmp-map> is defined and mounted
  useEffect(() => {
    let cancelled = false;
    let zoomListener: google.maps.MapsEventListener | null = null;

    async function attachInnerMap() {
      await customElements.whenDefined('gmp-map');
      if (cancelled) return;
      const mapEl = mapRef.current;
      const map = mapEl?.innerMap ?? null;
      if (!map) return;

      map.setOptions({
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: true,
      });

      setInnerMap(map);
      setCurrentZoom(map.getZoom() ?? INITIAL_MAP_ZOOM);

      zoomListener = map.addListener('zoom_changed', () => {
        const z = map.getZoom();
        if (typeof z === 'number') {
          setCurrentZoom(Math.round(z));
        }
      });
    }

    void attachInnerMap();

    return () => {
      cancelled = true;
      zoomListener?.remove();
    };
  }, []);

  // Create reusable InfoWindow instance
  useEffect(() => {
    if (!innerMap) return;
    const iw = new InfoWindow({
      disableAutoPan: false,
    });
    infoWindowRef.current = iw;
    return () => {
      iw.close();
      infoWindowRef.current = null;
    };
  }, [InfoWindow, innerMap]);

  // Manage Origin AdvancedMarkerElement (kept outside clusterer so user origin is always visible)
  useEffect(() => {
    if (!innerMap) return;

    if (originMarkerRef.current) {
      originMarkerRef.current.map = null;
      originMarkerRef.current = null;
    }

    const originPin = createOriginPinElement(origin.name);
    const originMarker = new AdvancedMarkerElement({
      map: innerMap,
      position: origin.location,
      title: `Starting Location: ${origin.name}`,
      zIndex: 2500,
    });
    originMarker.append(originPin);
    originMarkerRef.current = originMarker;

    const nextKey = `${origin.location.lat},${origin.location.lng}`;
    if (prevOriginKeyRef.current !== nextKey) {
      prevOriginKeyRef.current = nextKey;
      innerMap.panTo(origin.location);
    }

    return () => {
      originMarker.map = null;
      if (originMarkerRef.current === originMarker) {
        originMarkerRef.current = null;
      }
    };
  }, [AdvancedMarkerElement, innerMap, origin]);

  // Manage filtered branch AdvancedMarkerElements + MarkerClusterer
  useEffect(() => {
    if (!innerMap) return;

    if (clustererRef.current) {
      clustererRef.current.clearMarkers(true);
      clustererRef.current.setMap(null);
      clustererRef.current = null;
    }

    for (const entry of markersByIdRef.current.values()) {
      entry.marker.map = null;
    }
    markersByIdRef.current.clear();

    const markers: google.maps.marker.AdvancedMarkerElement[] = [];

    for (const branch of branches) {
      const pinEl = createBranchPinElement(branch, false, false);
      const marker = new AdvancedMarkerElement({
        position: branch.location,
        title: `${branch.name} (${BRANCH_TYPE_META[branch.branchType].label})`,
        gmpClickable: true,
        zIndex: 100,
      });
      marker.append(pinEl);
      marker.addEventListener('gmp-click', () => {
        onSelectBranchRef.current(branch.id);
      });

      markersByIdRef.current.set(branch.id, { marker, pinEl, branch });
      markers.push(marker);
    }

    const clusterRenderer = {
      render: (
        { count, position }: { count: number; position: google.maps.LatLng },
        stats: ClusterStats,
      ) => {
        const isLarge = count > Math.max(8, stats.clusters.markers.mean);
        const clusterEl = document.createElement('div');
        clusterEl.className = `gmp-cluster-badge ${
          isLarge ? 'is-large' : 'is-compact'
        }`;

        const countSpan = document.createElement('span');
        countSpan.className = 'gmp-cluster-count';
        countSpan.textContent = String(count);

        clusterEl.appendChild(countSpan);

        const clusterMarker = new AdvancedMarkerElement({
          position,
          zIndex: 1000 + count,
        });
        clusterMarker.append(clusterEl);
        return clusterMarker;
      },
    };

    const clusterer = new MarkerClusterer({
      map: innerMap,
      markers,
      algorithm: new SuperClusterAlgorithm({
        radius: 75,
        maxZoom: 14,
      }),
      renderer: clusterRenderer,
    });
    clustererRef.current = clusterer;

    return () => {
      clusterer.clearMarkers(true);
      clusterer.setMap(null);
      if (clustererRef.current === clusterer) {
        clustererRef.current = null;
      }
      for (const entry of markersByIdRef.current.values()) {
        entry.marker.map = null;
      }
      markersByIdRef.current.clear();
    };
  }, [AdvancedMarkerElement, branches, innerMap]);

  // Update selected/fastest styling in-place without tearing down MarkerClusterer
  useEffect(() => {
    for (const [id, entry] of markersByIdRef.current.entries()) {
      const isSelected = id === selectedBranchId;
      const isFastest = id === fastestBranchId;
      entry.pinEl.classList.toggle('is-selected', isSelected);
      entry.pinEl.classList.toggle('is-fastest', isFastest);
      entry.marker.zIndex = isSelected ? 2200 : isFastest ? 1500 : 100;
    }
  }, [branches, fastestBranchId, selectedBranchId]);

  // Render active Route.createPolylines() overlay and fit route bounds
  useEffect(() => {
    for (const polyline of activePolylinesRef.current) {
      polyline.setMap(null);
    }
    activePolylinesRef.current = [];

    if (!innerMap || !activeRoute) {
      return;
    }

    for (const polyline of activeRoute.polylines) {
      polyline.setMap(innerMap);
    }
    activePolylinesRef.current = activeRoute.polylines;

    if (activeRoute.path.length > 0) {
      const bounds = new LatLngBounds();
      bounds.extend(origin.location);
      for (const pt of activeRoute.path) {
        bounds.extend(pt);
      }
      innerMap.fitBounds(bounds, {
        top: 64,
        right: 64,
        bottom: 90,
        left: 64,
      });
    }

    return () => {
      for (const polyline of activePolylinesRef.current) {
        polyline.setMap(null);
      }
      activePolylinesRef.current = [];
    };
  }, [LatLngBounds, activeRoute, innerMap, origin.location]);

  // Open InfoWindow when a branch is selected
  useEffect(() => {
    const iw = infoWindowRef.current;
    if (!innerMap || !iw) return;

    if (!selectedBranchId) {
      iw.close();
      return;
    }

    const entry = markersByIdRef.current.get(selectedBranchId);
    if (!entry) {
      iw.close();
      return;
    }

    const content = buildInfoWindowContent(
      entry.branch,
      metricsById[entry.branch.id],
      entry.branch.id === fastestBranchId,
    );
    iw.setContent(content);

    // If marker is currently visible (unclustered), anchor directly; otherwise open at coordinates
    if (entry.marker.map) {
      iw.open({ anchor: entry.marker, map: innerMap });
    } else {
      iw.setPosition(entry.branch.location);
      iw.open({ map: innerMap });
    }
  }, [branches, fastestBranchId, innerMap, metricsById, selectedBranchId]);

  return (
    <main data-testid="map-container" className="map-container">
      <gmp-map
        ref={mapRef}
        center={INITIAL_MAP_CENTER}
        zoom={INITIAL_MAP_ZOOM}
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        style={{ width: '100%', height: '100%', display: 'block' }}
      />

      <div data-testid="map-legend" className="map-legend">
        <div className="map-legend-items">
          <span className="legend-item">
            <span className="legend-dot flagship" />
            Flagship
          </span>
          <span className="legend-item">
            <span className="legend-dot kiosk" />
            Kiosk
          </span>
          <span className="legend-item">
            <span className="legend-dot atm" />
            24/7 ATM
          </span>
          <span className="legend-item">
            <span className="legend-dot origin" />
            Origin
          </span>
          <span className="legend-item">
            <span className="legend-dot cluster" />
            Cluster
          </span>
        </div>
        <div className="map-zoom-hint">
          Zoom {currentZoom} ·{' '}
          {currentZoom <= 14
            ? 'Click any cluster or zoom in to expand custom branch pins'
            : 'Showing custom Advanced Markers by branch type'}
        </div>
      </div>
    </main>
  );
}
