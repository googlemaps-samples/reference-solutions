'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibraries } from '@googlemaps/react';
import { MarkerClusterer, type ClusterStats } from '@googlemaps/markerclusterer';
import { Layers, PenTool, Trash2 } from 'lucide-react';
import {
  TerraDraw,
  TerraDrawPolygonMode,
  TerraDrawRenderMode,
} from 'terra-draw';
import { TerraDrawGoogleMapsAdapter } from 'terra-draw-google-maps-adapter';
import { formatPriceCompact } from '@/data/listings';
import type {
  CommuteResult,
  LatLngLiteral,
  PlaceSearchResult,
  PropertyListing,
} from '@/types/real-estate';

const MAP_LIBRARIES: ['maps', 'marker', 'geometry', 'core'] = [
  'maps',
  'marker',
  'geometry',
  'core',
];
const INITIAL_CENTER: LatLngLiteral = { lat: 37.7749, lng: -122.4194 };
const ATTRIBUTION_IDS = ['gmp_git_agentsamples_v1.0.0'];
const MAP_ELEMENT_STYLE = { width: '100%', height: '100%', display: 'block' } as const;

interface MapPaneProps {
  allListings: PropertyListing[];
  filteredListings: PropertyListing[];
  selectedListing: PropertyListing | null;
  hoveredListingId: string | null;
  selectionSeq: number;
  searchAreaRing: LatLngLiteral[] | null;
  clearAreaSignal: number;
  targetPlace: PlaceSearchResult | null;
  commuteResult: CommuteResult | null;
  onSelectListing: (id: string) => void;
  onHoverListing: (id: string | null) => void;
  onSearchAreaChange: (ring: LatLngLiteral[] | null) => void;
}

export function MapPane({
  allListings,
  filteredListings,
  selectedListing,
  hoveredListingId,
  selectionSeq,
  searchAreaRing,
  clearAreaSignal,
  targetPlace,
  commuteResult,
  onSelectListing,
  onHoverListing,
  onSearchAreaChange,
}: MapPaneProps) {
  const [mapsLib, markerLib, geometryLib, coreLib] = useMapsLibraries(MAP_LIBRARIES);
  const mapElementRef = useRef<google.maps.MapElement>(null);
  const innerMapRef = useRef<google.maps.Map | null>(null);
  const [mapReady, setMapReady] = useState(false);

  const [mapType, setMapType] = useState<'roadmap' | 'satellite'>('roadmap');
  const [isDrawing, setIsDrawing] = useState(false);

  const onSelectRef = useRef(onSelectListing);
  onSelectRef.current = onSelectListing;
  const onHoverRef = useRef(onHoverListing);
  onHoverRef.current = onHoverListing;
  const onSearchAreaRef = useRef(onSearchAreaChange);
  onSearchAreaRef.current = onSearchAreaChange;

  const markerRegistryRef = useRef<
    Map<
      string,
      {
        marker: google.maps.marker.AdvancedMarkerElement;
        pillEl: HTMLButtonElement;
      }
    >
  >(new Map());
  const clustererRef = useRef<MarkerClusterer | null>(null);

  const selectedPolygonRef = useRef<google.maps.Polygon | null>(null);
  const hoverPolygonRef = useRef<google.maps.Polygon | null>(null);
  const commutePolylineRef = useRef<google.maps.Polyline | null>(null);
  const workplaceMarkerRef = useRef<google.maps.marker.AdvancedMarkerElement | null>(null);
  const terraDrawRef = useRef<TerraDraw | null>(null);

  // Obtain underlying google.maps.Map once <gmp-map> upgrades
  useEffect(() => {
    let cancelled = false;

    async function attachInnerMap() {
      await customElements.whenDefined('gmp-map');
      if (cancelled) return;
      const el = mapElementRef.current;
      if (!el?.innerMap) return;

      innerMapRef.current = el.innerMap;
      el.innerMap.setOptions({
        streetViewControl: false,
        mapTypeControl: false,
        fullscreenControl: true,
        zoomControl: true,
      });
      setMapReady(true);
    }

    void attachInnerMap();
    return () => {
      cancelled = true;
    };
  }, [mapsLib]);

  // Create AdvancedMarkerElement price pills and MarkerClusterer
  useEffect(() => {
    const innerMap = innerMapRef.current;
    if (!mapReady || !innerMap || !markerLib) return;

    const registry = markerRegistryRef.current;
    if (registry.size === 0) {
      for (const listing of allListings) {
        const pillEl = document.createElement('button');
        pillEl.type = 'button';
        pillEl.className = 'price-pill-marker';
        pillEl.dataset.listingId = listing.id;
        pillEl.setAttribute(
          'aria-label',
          `${listing.address}, ${formatPriceCompact(listing.price)}`
        );
        pillEl.textContent = formatPriceCompact(listing.price);

        pillEl.addEventListener('pointerenter', () => {
          onHoverRef.current(listing.id);
        });
        pillEl.addEventListener('pointerleave', () => {
          onHoverRef.current(null);
        });

        const marker = new markerLib.AdvancedMarkerElement({
          position: { lat: listing.lat, lng: listing.lng },
          content: pillEl,
          title: `${listing.title} (${formatPriceCompact(listing.price)})`,
          gmpClickable: true,
        });

        marker.addListener('gmp-click', () => {
          onSelectRef.current(listing.id);
        });

        registry.set(listing.id, { marker, pillEl });
      }
    }

    if (!clustererRef.current) {
      const renderer = {
        render: (
          { count, position }: { count: number; position: google.maps.LatLng },
          stats: ClusterStats
        ) => {
          const isLarge = count > Math.max(4, stats.clusters.markers.mean);
          const div = document.createElement('div');
          div.className = `cluster-pill-marker${isLarge ? ' is-large' : ''}`;
          div.textContent = String(count);

          return new markerLib.AdvancedMarkerElement({
            position,
            content: div,
            zIndex: 1000 + count,
          });
        },
      };

      clustererRef.current = new MarkerClusterer({
        markers: [],
        map: innerMap,
        renderer,
      });
    }

    return () => {
      if (clustererRef.current) {
        clustererRef.current.clearMarkers();
        clustererRef.current.setMap(null);
        clustererRef.current = null;
      }
      for (const { marker } of registry.values()) {
        marker.map = null;
      }
      registry.clear();
    };
  }, [allListings, mapReady, markerLib]);

  // Synchronize clustered markers with filteredListings
  useEffect(() => {
    const clusterer = clustererRef.current;
    if (!mapReady || !clusterer) return;

    const activeMarkers = filteredListings
      .map((l) => markerRegistryRef.current.get(l.id)?.marker)
      .filter((m): m is google.maps.marker.AdvancedMarkerElement => Boolean(m));

    clusterer.clearMarkers();
    if (activeMarkers.length > 0) {
      clusterer.addMarkers(activeMarkers);
    }
  }, [filteredListings, mapReady]);

  // Bidirectional hover + selected marker highlight without disturbing cluster state
  useEffect(() => {
    const selectedId = selectedListing?.id ?? null;
    for (const [id, { marker, pillEl }] of markerRegistryRef.current.entries()) {
      const isSelected = id === selectedId;
      const isHovered = id === hoveredListingId;
      pillEl.classList.toggle('is-selected', isSelected);
      pillEl.classList.toggle('is-hovered', isHovered);
      marker.zIndex = isSelected ? 400 : isHovered ? 350 : 100;
    }
  }, [selectedListing?.id, hoveredListingId]);

  // Render cadastral parcel Polygon for the selected listing
  useEffect(() => {
    const innerMap = innerMapRef.current;
    if (!mapReady || !innerMap || !mapsLib) return;

    if (!selectedListing) {
      if (selectedPolygonRef.current) {
        selectedPolygonRef.current.setMap(null);
      }
      return;
    }

    if (!selectedPolygonRef.current) {
      selectedPolygonRef.current = new mapsLib.Polygon({
        paths: selectedListing.parcelPolygon,
        strokeColor: '#0f766e',
        strokeOpacity: 0.96,
        strokeWeight: 2.5,
        fillColor: '#14b8a6',
        fillOpacity: 0.3,
        clickable: false,
        zIndex: 20,
        map: innerMap,
      });
    } else {
      selectedPolygonRef.current.setPaths(selectedListing.parcelPolygon);
      selectedPolygonRef.current.setMap(innerMap);
    }
  }, [mapReady, mapsLib, selectedListing]);

  // Pan and zoom when user explicitly selects a property
  useEffect(() => {
    const innerMap = innerMapRef.current;
    if (!mapReady || !innerMap || !selectedListing || selectionSeq === 0) return;

    innerMap.panTo({ lat: selectedListing.lat, lng: selectedListing.lng });
    const currentZoom = innerMap.getZoom() ?? 13;
    if (currentZoom < 15) {
      innerMap.setZoom(16);
    }
  }, [mapReady, selectedListing, selectionSeq]);

  // Hover preview parcel polygon
  useEffect(() => {
    const innerMap = innerMapRef.current;
    if (!mapReady || !innerMap || !mapsLib) return;

    const hovered =
      hoveredListingId && hoveredListingId !== selectedListing?.id
        ? allListings.find((l) => l.id === hoveredListingId) ?? null
        : null;

    if (!hovered) {
      if (hoverPolygonRef.current) {
        hoverPolygonRef.current.setMap(null);
      }
      return;
    }

    if (!hoverPolygonRef.current) {
      hoverPolygonRef.current = new mapsLib.Polygon({
        paths: hovered.parcelPolygon,
        strokeColor: '#1d4ed8',
        strokeOpacity: 0.9,
        strokeWeight: 2,
        fillColor: '#3b82f6',
        fillOpacity: 0.2,
        clickable: false,
        zIndex: 18,
        map: innerMap,
      });
    } else {
      hoverPolygonRef.current.setPaths(hovered.parcelPolygon);
      hoverPolygonRef.current.setMap(innerMap);
    }
  }, [allListings, hoveredListingId, mapReady, mapsLib, selectedListing?.id]);

  // Initialize Terra Draw polygon search-area tool
  useEffect(() => {
    const innerMap = innerMapRef.current;
    if (!mapReady || !innerMap) return;

    let disposed = false;
    let projectionListener: google.maps.MapsEventListener | null = null;

    const initTerraDraw = () => {
      if (disposed || terraDrawRef.current) return;

      const draw = new TerraDraw({
        adapter: new TerraDrawGoogleMapsAdapter({
          lib: google.maps,
          map: innerMap,
          coordinatePrecision: 9,
        }),
        modes: [
          new TerraDrawPolygonMode({
            styles: {
              fillColor: '#2563eb',
              fillOpacity: 0.14,
              outlineColor: '#1d4ed8',
              outlineWidth: 2,
              closingPointColor: '#1d4ed8',
              closingPointOutlineColor: '#ffffff',
              closingPointOutlineWidth: 2,
              closingPointWidth: 5,
            },
          }),
          new TerraDrawRenderMode({
            modeName: 'idle',
            styles: {
              polygonFillColor: '#2563eb',
              polygonFillOpacity: 0.14,
              polygonOutlineColor: '#1d4ed8',
              polygonOutlineWidth: 2,
            },
          }),
        ],
      });

      draw.on('finish', (finishedId) => {
        const snapshot = draw.getSnapshot();
        const extraIds = snapshot
          .filter((f) => f.id !== finishedId && f.id !== undefined)
          .map((f) => f.id as string);
        if (extraIds.length > 0) {
          draw.removeFeatures(extraIds);
        }

        const finished = draw.getSnapshotFeature(finishedId);
        if (finished && finished.geometry.type === 'Polygon') {
          const outerRing = finished.geometry.coordinates[0] ?? [];
          const ring: LatLngLiteral[] = outerRing.map(([lng, lat]) => ({
            lat,
            lng,
          }));
          onSearchAreaRef.current(ring.length >= 3 ? ring : null);
        }

        draw.setMode('idle');
        setIsDrawing(false);
      });

      draw.start();
      draw.setMode('idle');
      terraDrawRef.current = draw;
    };

    if (innerMap.getProjection()) {
      initTerraDraw();
    } else {
      projectionListener = google.maps.event.addListenerOnce(
        innerMap,
        'projection_changed',
        initTerraDraw
      );
    }

    return () => {
      disposed = true;
      projectionListener?.remove();
      if (terraDrawRef.current) {
        try {
          terraDrawRef.current.stop();
        } catch {
          // Ignore teardown errors if map already unmounted
        }
        terraDrawRef.current = null;
      }
    };
  }, [mapReady]);

  // Clear Terra Draw when parent requests reset
  useEffect(() => {
    if (clearAreaSignal === 0) return;
    const draw = terraDrawRef.current;
    if (draw) {
      draw.clear();
      draw.setMode('idle');
    }
    setIsDrawing(false);
  }, [clearAreaSignal]);

  // Pan/fit bounds when TopFilterBar autocomplete selects a neighborhood/address
  useEffect(() => {
    const innerMap = innerMapRef.current;
    if (!mapReady || !innerMap || !coreLib || !targetPlace) return;

    if (targetPlace.viewport) {
      const bounds = new coreLib.LatLngBounds(
        targetPlace.viewport.low,
        targetPlace.viewport.high
      );
      innerMap.fitBounds(bounds);
    } else {
      innerMap.panTo(targetPlace.location);
      innerMap.setZoom(14);
    }
  }, [coreLib, mapReady, targetPlace]);

  // Render commute route polyline + workplace pin when commute is computed
  useEffect(() => {
    const innerMap = innerMapRef.current;
    if (!mapReady || !innerMap || !mapsLib || !markerLib || !geometryLib || !coreLib) {
      return;
    }

    if (!commuteResult) {
      if (commutePolylineRef.current) {
        commutePolylineRef.current.setMap(null);
      }
      if (workplaceMarkerRef.current) {
        workplaceMarkerRef.current.map = null;
      }
      return;
    }

    const pinBadge = document.createElement('div');
    pinBadge.className = 'workplace-pin-badge';
    pinBadge.textContent = 'Workplace';

    if (!workplaceMarkerRef.current) {
      workplaceMarkerRef.current = new markerLib.AdvancedMarkerElement({
        position: commuteResult.destinationLocation,
        content: pinBadge,
        title: commuteResult.destinationAddress,
        map: innerMap,
        zIndex: 300,
      });
    } else {
      workplaceMarkerRef.current.position = commuteResult.destinationLocation;
      workplaceMarkerRef.current.title = commuteResult.destinationAddress;
      workplaceMarkerRef.current.map = innerMap;
    }

    if (commuteResult.encodedPolyline) {
      const path = geometryLib.encoding.decodePath(commuteResult.encodedPolyline);
      if (!commutePolylineRef.current) {
        commutePolylineRef.current = new mapsLib.Polyline({
          path,
          strokeColor: '#2563eb',
          strokeOpacity: 0.9,
          strokeWeight: 5,
          zIndex: 15,
          map: innerMap,
        });
      } else {
        commutePolylineRef.current.setPath(path);
        commutePolylineRef.current.setMap(innerMap);
      }

      const bounds = new coreLib.LatLngBounds();
      for (const pt of path) {
        bounds.extend(pt);
      }
      innerMap.fitBounds(bounds, 70);
    } else if (commutePolylineRef.current) {
      commutePolylineRef.current.setMap(null);
    }
  }, [commuteResult, coreLib, geometryLib, mapReady, mapsLib, markerLib]);

  const handleToggleDrawArea = useCallback(() => {
    const draw = terraDrawRef.current;
    if (!draw) return;

    if (isDrawing) {
      draw.setMode('idle');
      setIsDrawing(false);
      return;
    }

    draw.clear();
    onSearchAreaRef.current(null);
    draw.setMode('polygon');
    setIsDrawing(true);
  }, [isDrawing]);

  const handleClearArea = useCallback(() => {
    const draw = terraDrawRef.current;
    if (draw) {
      draw.clear();
      draw.setMode('idle');
    }
    setIsDrawing(false);
    onSearchAreaRef.current(null);
  }, []);

  const handleToggleMapType = useCallback(() => {
    const innerMap = innerMapRef.current;
    const nextType = mapType === 'roadmap' ? 'satellite' : 'roadmap';
    setMapType(nextType);
    if (innerMap) {
      innerMap.setMapTypeId(nextType);
    }
  }, [mapType]);

  return (
    <div id="map-container" data-testid="map-container" className="map-pane">
      <div className="map-floating-controls">
        <button
          id="draw-area-btn"
          data-testid="draw-area-btn"
          type="button"
          className={`map-ctrl-btn${isDrawing ? ' is-active' : ''}`}
          onClick={handleToggleDrawArea}
        >
          <PenTool size={14} />
          {isDrawing ? 'Cancel Drawing' : 'Draw Search Area'}
        </button>

        <button
          id="clear-area-btn"
          data-testid="clear-area-btn"
          type="button"
          className="map-ctrl-btn"
          disabled={!searchAreaRing && !isDrawing}
          onClick={handleClearArea}
        >
          <Trash2 size={14} />
          Clear Area
        </button>

        <button
          id="map-type-toggle"
          data-testid="map-type-toggle"
          type="button"
          className={`map-ctrl-btn${mapType === 'satellite' ? ' is-active' : ''}`}
          onClick={handleToggleMapType}
        >
          <Layers size={14} />
          {mapType === 'roadmap' ? 'Satellite' : 'Roadmap'}
        </button>

        {isDrawing && (
          <div className="map-status-pill">
            Click map vertices to draw search polygon; click start point to finish.
          </div>
        )}
        {!isDrawing && searchAreaRing && (
          <div className="map-status-pill">
            Search Area Active · {filteredListings.length} matching
          </div>
        )}
      </div>

      <gmp-map
        ref={mapElementRef}
        mapId="DEMO_MAP_ID"
        center={INITIAL_CENTER}
        zoom={13}
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        style={MAP_ELEMENT_STYLE}
      />

      {selectedListing && (
        <div className="map-legend-pill">
          <span className="legend-swatch">
            <span className="parcel-swatch-box" />
            Parcel {selectedListing.apn} ({selectedListing.lotSqFt.toLocaleString()} sq ft)
          </span>
          {commuteResult?.encodedPolyline && (
            <span className="legend-swatch">
              <span className="route-swatch-line" />
              Commute Route
            </span>
          )}
        </div>
      )}
    </div>
  );
}
