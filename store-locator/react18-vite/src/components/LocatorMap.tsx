import React, { useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  useMap,
  useMapsLibrary
} from '@vis.gl/react-google-maps';
import {
  MarkerClusterer,
  SuperClusterAlgorithm,
  type ClusterStats
} from '@googlemaps/markerclusterer';
import { Clock, Layers, Navigation, Star, Zap } from 'lucide-react';
import type {
  ActiveRouteInfo,
  BranchLocation,
  BranchType,
  OriginPoint,
  RouteMetrics,
  TravelModeKey
} from '../types/locator';
import { useActiveRoute } from '../hooks/useActiveRoute';
import {
  BRANCH_TYPE_META,
  getTodayHoursLabel,
  NYC_CENTER,
  NYC_DEFAULT_ZOOM
} from '../utils/branchClassifier';

interface LocatorMapProps {
  origin: OriginPoint;
  branches: BranchLocation[];
  metricsByBranchId: Record<string, RouteMetrics>;
  fastestBranchId: string | null;
  selectedBranchId: string | null;
  travelMode: TravelModeKey;
  onSelectBranch: (branchId: string) => void;
  onClearSelection: () => void;
  onActiveRouteChange: (
    route: ActiveRouteInfo | null,
    isRouting: boolean,
    routeError: string | null
  ) => void;
}

function createSvgIcon(branchType: BranchType): SVGSVGElement {
  const svgNs = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNs, 'svg');
  svg.setAttribute('width', '15');
  svg.setAttribute('height', '15');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2.25');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  const addPath = (d: string) => {
    const p = document.createElementNS(svgNs, 'path');
    p.setAttribute('d', d);
    svg.appendChild(p);
  };

  if (branchType === 'flagship') {
    addPath('M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z');
    addPath('M9 22V12h6v10');
  } else if (branchType === 'kiosk') {
    addPath('M17 8h1a4 4 0 1 1 0 8h-1');
    addPath('M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z');
    addPath('M6 2v3');
    addPath('M10 2v3');
    addPath('M14 2v3');
  } else {
    const rect = document.createElementNS(svgNs, 'rect');
    rect.setAttribute('width', '20');
    rect.setAttribute('height', '12');
    rect.setAttribute('x', '2');
    rect.setAttribute('y', '6');
    rect.setAttribute('rx', '2');
    svg.appendChild(rect);
    const circle = document.createElementNS(svgNs, 'circle');
    circle.setAttribute('cx', '12');
    circle.setAttribute('cy', '12');
    circle.setAttribute('r', '2');
    svg.appendChild(circle);
    addPath('M6 12h.01M18 12h.01');
  }

  return svg;
}

function buildBranchPinElement(
  branch: BranchLocation,
  isSelected: boolean,
  isFastest: boolean
): HTMLDivElement {
  const wrapper = document.createElement('div');
  wrapper.className = `branch-pin branch-pin--${branch.branchType}`;
  wrapper.dataset.branchId = branch.id;
  wrapper.dataset.branchType = branch.branchType;
  if (isSelected) {
    wrapper.classList.add('is-selected');
  }
  if (isFastest) {
    wrapper.classList.add('is-fastest');
  }

  const badge = document.createElement('div');
  badge.className = 'branch-pin-bubble';
  badge.appendChild(createSvgIcon(branch.branchType));

  const label = document.createElement('span');
  label.className = 'branch-pin-tag';
  label.textContent = BRANCH_TYPE_META[branch.branchType].shortLabel;
  badge.appendChild(label);

  if (isFastest) {
    const bolt = document.createElement('span');
    bolt.className = 'branch-pin-fastest-dot';
    bolt.textContent = '★';
    bolt.title = 'Fastest nearby branch';
    badge.appendChild(bolt);
  }

  const pointer = document.createElement('div');
  pointer.className = 'branch-pin-pointer';

  wrapper.appendChild(badge);
  wrapper.appendChild(pointer);
  return wrapper;
}

interface ClusteredBranchMarkersProps {
  branches: BranchLocation[];
  selectedBranchId: string | null;
  fastestBranchId: string | null;
  onSelectBranch: (branchId: string) => void;
}

const ClusteredBranchMarkers: React.FC<ClusteredBranchMarkersProps> = ({
  branches,
  selectedBranchId,
  fastestBranchId,
  onSelectBranch
}) => {
  const map = useMap();
  const markerLib = useMapsLibrary('marker');

  const clustererRef = useRef<MarkerClusterer | null>(null);
  const markersRecordRef = useRef<
    Record<
      string,
      {
        marker: google.maps.marker.AdvancedMarkerElement;
        branch: BranchLocation;
        cleanupListener: () => void;
      }
    >
  >({});

  const onSelectBranchRef = useRef(onSelectBranch);
  onSelectBranchRef.current = onSelectBranch;

  const selectedIdRef = useRef(selectedBranchId);
  selectedIdRef.current = selectedBranchId;

  const fastestIdRef = useRef(fastestBranchId);
  fastestIdRef.current = fastestBranchId;

  const branchesKey = branches.map((b) => b.id).join(',');

  // Initialize MarkerClusterer when map and marker library are ready
  useEffect(() => {
    if (!map || !markerLib) {
      return;
    }

    const renderer = {
      render: (
        { count, position }: { count: number; position: google.maps.LatLng },
        stats: ClusterStats
      ) => {
        const isLarge = count > Math.max(8, stats.clusters.markers.mean);
        const clusterEl = document.createElement('div');
        clusterEl.className = `cluster-badge ${isLarge ? 'is-large' : 'is-medium'}`;

        const countSpan = document.createElement('span');
        countSpan.className = 'cluster-badge-count';
        countSpan.textContent = String(count);

        const subSpan = document.createElement('span');
        subSpan.className = 'cluster-badge-label';
        subSpan.textContent = count === 1 ? 'branch' : 'branches';

        clusterEl.appendChild(countSpan);
        clusterEl.appendChild(subSpan);

        return new markerLib.AdvancedMarkerElement({
          position,
          content: clusterEl,
          zIndex: 1000 + count
        });
      }
    };

    const clusterer = new MarkerClusterer({
      map,
      markers: [],
      algorithm: new SuperClusterAlgorithm({
        maxZoom: 15,
        radius: 68
      }),
      renderer
    });

    clustererRef.current = clusterer;

    return () => {
      clusterer.clearMarkers(true);
      clusterer.setMap(null);
      clustererRef.current = null;
    };
  }, [map, markerLib]);

  // Rebuild clustered markers when visible filtered branches change
  useEffect(() => {
    if (!map || !markerLib || !clustererRef.current) {
      return;
    }

    // Clear previous markers and listeners
    clustererRef.current.clearMarkers(true);
    for (const entry of Object.values(markersRecordRef.current)) {
      entry.cleanupListener();
      entry.marker.map = null;
    }
    markersRecordRef.current = {};

    const createdMarkers: google.maps.marker.AdvancedMarkerElement[] = [];

    for (const branch of branches) {
      const isSelected = branch.id === selectedIdRef.current;
      const isFastest = branch.id === fastestIdRef.current;
      const content = buildBranchPinElement(branch, isSelected, isFastest);

      const marker = new markerLib.AdvancedMarkerElement({
        position: branch.location,
        content,
        title: `${branch.name} (${BRANCH_TYPE_META[branch.branchType].label})`,
        gmpClickable: true,
        zIndex: isSelected ? 900 : isFastest ? 600 : 300
      });

      const handleClick = () => {
        onSelectBranchRef.current(branch.id);
      };
      marker.addEventListener('gmp-click', handleClick);

      markersRecordRef.current[branch.id] = {
        marker,
        branch,
        cleanupListener: () => {
          marker.removeEventListener('gmp-click', handleClick);
        }
      };

      createdMarkers.push(marker);
    }

    clustererRef.current.addMarkers(createdMarkers);

    return () => {
      if (clustererRef.current) {
        clustererRef.current.clearMarkers(true);
      }
      for (const entry of Object.values(markersRecordRef.current)) {
        entry.cleanupListener();
        entry.marker.map = null;
      }
      markersRecordRef.current = {};
    };
  }, [map, markerLib, branchesKey]);

  // Update pin visual highlights in-place when selection or fastest badge changes
  useEffect(() => {
    for (const entry of Object.values(markersRecordRef.current)) {
      const isSelected = entry.branch.id === selectedBranchId;
      const isFastest = entry.branch.id === fastestBranchId;
      entry.marker.content = buildBranchPinElement(
        entry.branch,
        isSelected,
        isFastest
      );
      entry.marker.zIndex = isSelected ? 900 : isFastest ? 600 : 300;
    }
  }, [selectedBranchId, fastestBranchId]);

  return null;
};

interface RouteControllerProps {
  origin: OriginPoint;
  selectedBranch: BranchLocation | null;
  travelMode: TravelModeKey;
  onActiveRouteChange: (
    route: ActiveRouteInfo | null,
    isRouting: boolean,
    routeError: string | null
  ) => void;
}

const RouteController: React.FC<RouteControllerProps> = ({
  origin,
  selectedBranch,
  travelMode,
  onActiveRouteChange
}) => {
  const { activeRoute, isRouting, routeError } = useActiveRoute(
    origin.location,
    selectedBranch,
    travelMode
  );

  const callbackRef = useRef(onActiveRouteChange);
  callbackRef.current = onActiveRouteChange;

  useEffect(() => {
    callbackRef.current(activeRoute, isRouting, routeError);
  }, [activeRoute, isRouting, routeError]);

  return null;
};

export const LocatorMap: React.FC<LocatorMapProps> = ({
  origin,
  branches,
  metricsByBranchId,
  fastestBranchId,
  selectedBranchId,
  travelMode,
  onSelectBranch,
  onClearSelection,
  onActiveRouteChange
}) => {
  const [zoomLevel, setZoomLevel] = useState<number>(NYC_DEFAULT_ZOOM);

  const selectedBranch =
    branches.find((b) => b.id === selectedBranchId) ?? null;
  const selectedMetrics = selectedBranch
    ? metricsByBranchId[selectedBranch.id]
    : undefined;

  return (
    <div className="map-pane" data-testid="map-container">
      <GoogleMap
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}
        defaultCenter={NYC_CENTER}
        defaultZoom={NYC_DEFAULT_ZOOM}
        gestureHandling="greedy"
        mapTypeControl={false}
        streetViewControl={false}
        fullscreenControl={true}
        onZoomChanged={(ev) => {
          setZoomLevel(Math.round(ev.detail.zoom));
        }}
        style={{ width: '100%', height: '100%' }}
      >
        <ClusteredBranchMarkers
          branches={branches}
          selectedBranchId={selectedBranchId}
          fastestBranchId={fastestBranchId}
          onSelectBranch={onSelectBranch}
        />

        <RouteController
          origin={origin}
          selectedBranch={selectedBranch}
          travelMode={travelMode}
          onActiveRouteChange={onActiveRouteChange}
        />

        <AdvancedMarker
          position={origin.location}
          zIndex={2000}
          title={`Origin: ${origin.name}`}
        >
          <div className="origin-marker" aria-label={`Origin: ${origin.name}`}>
            <span className="origin-marker-pulse" />
            <span className="origin-marker-core">
              <Navigation size={13} aria-hidden="true" />
              <span>YOU</span>
            </span>
          </div>
        </AdvancedMarker>

        {selectedBranch && (
          <InfoWindow
            position={selectedBranch.location}
            pixelOffset={[0, -44]}
            onCloseClick={onClearSelection}
          >
            <div className="map-infowindow">
              <div className="infowindow-header">
                <span
                  className="infowindow-type"
                  style={{
                    color: BRANCH_TYPE_META[selectedBranch.branchType].color,
                    backgroundColor:
                      BRANCH_TYPE_META[selectedBranch.branchType].bgTint
                  }}
                >
                  {BRANCH_TYPE_META[selectedBranch.branchType].label}
                </span>
                {selectedBranch.id === fastestBranchId && (
                  <span className="infowindow-fastest">
                    <Zap size={11} aria-hidden="true" />
                    Fastest
                  </span>
                )}
              </div>
              <h3 className="infowindow-title">{selectedBranch.name}</h3>
              <p className="infowindow-address">{selectedBranch.address}</p>

              <div className="infowindow-meta">
                {selectedBranch.rating !== null && (
                  <span className="infowindow-rating">
                    <Star size={12} fill="currentColor" aria-hidden="true" />
                    {selectedBranch.rating.toFixed(1)}
                    {selectedBranch.userRatingCount !== null &&
                      ` (${selectedBranch.userRatingCount})`}
                  </span>
                )}
                {selectedMetrics && (
                  <span className="infowindow-eta">
                    {selectedMetrics.durationText} ·{' '}
                    {selectedMetrics.distanceText}
                  </span>
                )}
              </div>

              {getTodayHoursLabel(selectedBranch.weekdayDescriptions) && (
                <div className="infowindow-hours">
                  <Clock size={12} aria-hidden="true" />
                  <span>
                    {getTodayHoursLabel(selectedBranch.weekdayDescriptions)}
                  </span>
                </div>
              )}
            </div>
          </InfoWindow>
        )}
      </GoogleMap>

      <div className="map-legend" data-testid="map-legend">
        <div className="legend-header">
          <Layers size={14} aria-hidden="true" />
          <span>NYC Branch Network</span>
          <span className="legend-zoom-pill">Zoom {zoomLevel}</span>
        </div>
        <div className="legend-items">
          <div className="legend-item">
            <span className="legend-dot flagship" />
            <span>Flagship Store</span>
          </div>
          <div className="legend-item">
            <span className="legend-dot kiosk" />
            <span>Express Kiosk</span>
          </div>
          <div className="legend-item">
            <span className="legend-dot atm" />
            <span>24/7 ATM</span>
          </div>
          <div className="legend-item">
            <span className="legend-dot origin" />
            <span>Your Origin</span>
          </div>
        </div>
        <div className="legend-hint">
          {zoomLevel <= 15
            ? 'Zoom in or click a cluster to inspect individual pins'
            : 'Click any branch marker to compute live route'}
        </div>
      </div>
    </div>
  );
};
