'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  MapsLibraryLoader,
  useMapsLibrary,
  type LibraryName,
} from '@googlemaps/react';
import { MapsErrorBoundary } from '@/components/MapsErrorBoundary';
import {
  ATTRIBUTION_IDS,
  CART_SUBTOTAL,
  CART_TAX,
  CHICAGO_LOCATION_BIAS,
  DELIVERY_ZONE_POLYGON,
  INITIAL_MAP_CENTER,
  INITIAL_MAP_ZOOM,
  KITCHEN_HUB,
  MAX_ROAD_DISTANCE_METERS,
  PRESET_ADDRESSES,
  SAMPLE_CART_ITEMS,
  SEED_CUSTOMER_ADDRESS,
  US_REGION_CODES,
  calculateDeliveryTier,
  formatCurrency,
  formatDistanceKm,
  formatDurationMinutes,
  formatEtaClock,
  type AddressValidationResponseData,
  type ComputedRouteData,
  type LatLngPoint,
} from '@/lib/delivery-config';

const MAPS_LIBRARIES: LibraryName[] = [
  'maps',
  'marker',
  'places',
  'addressValidation',
  'routes',
  'geometry',
  'core',
];

const SIMULATION_DURATION_MS = 28000;

interface SegmentMetric {
  start: LatLngPoint;
  end: LatLngPoint;
  cumulativeStart: number;
  lengthMeters: number;
}

function interpolateAlongRoute(
  segments: SegmentMetric[],
  totalLength: number,
  progress: number
): LatLngPoint | null {
  if (segments.length === 0) return null;
  if (progress <= 0) return segments[0].start;
  if (progress >= 1 || totalLength <= 0) {
    return segments[segments.length - 1].end;
  }

  const targetDist = progress * totalLength;
  for (const seg of segments) {
    if (targetDist <= seg.cumulativeStart + seg.lengthMeters) {
      const localT =
        seg.lengthMeters > 0
          ? (targetDist - seg.cumulativeStart) / seg.lengthMeters
          : 0;
      const clampedT = Math.max(0, Math.min(1, localT));
      return {
        lat: seg.start.lat + (seg.end.lat - seg.start.lat) * clampedT,
        lng: seg.start.lng + (seg.end.lng - seg.start.lng) * clampedT,
      };
    }
  }
  return segments[segments.length - 1].end;
}

function MapLoadingFallback() {
  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="top-bar-brand">
          <span className="brand-dot" aria-hidden="true" />
          <div>
            <h1>Fulton Market Express</h1>
            <p className="brand-subtitle">
              Chicago On-Demand Restaurant &amp; Grocery Delivery
            </p>
          </div>
        </div>
        <div className="top-bar-meta">
          <span className="hub-badge">{KITCHEN_HUB.shortName}</span>
          <span className="status-pill status-neutral">Loading Maps SDK...</span>
        </div>
      </header>
      <div className="workspace-split">
        <aside className="sidebar-panel">
          <div className="card skeleton-card">
            <div className="skeleton-line wide" />
            <div className="skeleton-line medium" />
            <div className="skeleton-line short" />
          </div>
        </aside>
        <main className="map-panel">
          <div className="map-placeholder">
            Initializing Google Maps Platform libraries...
          </div>
        </main>
      </div>
    </div>
  );
}

function DeliveryWorkspace() {
  const mapsLib = useMapsLibrary('maps');
  const coreLib = useMapsLibrary('core');
  const geometryLib = useMapsLibrary('geometry');

  const mapRef = useRef<google.maps.MapElement>(null);
  const autocompleteRef = useRef<google.maps.places.PlaceAutocompleteElement>(null);
  const courierMarkerRef = useRef<google.maps.marker.AdvancedMarkerElement>(null);
  const zonePolygonRef = useRef<google.maps.Polygon | null>(null);
  const routePolylineRef = useRef<google.maps.Polyline | null>(null);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const didSeedRef = useRef(false);
  const requestSeqRef = useRef(0);

  const [addressQuery, setAddressQuery] = useState<string>(SEED_CUSTOMER_ADDRESS);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const [validationData, setValidationData] =
    useState<AddressValidationResponseData | null>(null);
  const [customerCoords, setCustomerCoords] = useState<LatLngPoint | null>(null);
  const [insidePolygon, setInsidePolygon] = useState<boolean | null>(null);
  const [routeData, setRouteData] = useState<ComputedRouteData | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [staticImageError, setStaticImageError] = useState<boolean>(false);

  const [orderId, setOrderId] = useState<string>('CHI-4829');
  const [orderPlaced, setOrderPlaced] = useState<boolean>(false);
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [courierProgress, setCourierProgress] = useState<number>(0);

  const progressRef = useRef<number>(0);
  const lastUiSyncRef = useRef<number>(0);
  const rafIdRef = useRef<number | null>(null);

  // Initialize Chicago Delivery Zone Polygon and InfoWindow on innerMap
  useEffect(() => {
    const innerMap = mapRef.current?.innerMap;
    if (!innerMap) return;

    innerMap.setOptions({
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: true,
      clickableIcons: false,
    });

    const polygon = new mapsLib.Polygon({
      paths: DELIVERY_ZONE_POLYGON,
      strokeColor: '#0F766E',
      strokeOpacity: 0.9,
      strokeWeight: 2.5,
      fillColor: '#14B8A6',
      fillOpacity: 0.13,
      clickable: false,
      map: innerMap,
    });
    zonePolygonRef.current = polygon;

    const infoWindow = new mapsLib.InfoWindow();
    infoWindowRef.current = infoWindow;

    return () => {
      polygon.setMap(null);
      zonePolygonRef.current = null;
      infoWindow.close();
      infoWindowRef.current = null;
      if (routePolylineRef.current) {
        routePolylineRef.current.setMap(null);
        routePolylineRef.current = null;
      }
    };
  }, [mapsLib]);

  // Decode route polyline into segment metrics for constant-speed courier interpolation
  const { decodedPoints, segmentMetrics, totalPathMeters } = useMemo(() => {
    if (!routeData?.encodedPolyline) {
      return {
        decodedPoints: [] as LatLngPoint[],
        segmentMetrics: [] as SegmentMetric[],
        totalPathMeters: 0,
      };
    }

    const latLngPath = geometryLib.encoding.decodePath(routeData.encodedPolyline);
    const points: LatLngPoint[] = latLngPath.map((pt) => ({
      lat: pt.lat(),
      lng: pt.lng(),
    }));

    const segments: SegmentMetric[] = [];
    let cumulative = 0;

    for (let i = 0; i < latLngPath.length - 1; i++) {
      const len = geometryLib.spherical.computeDistanceBetween(
        latLngPath[i],
        latLngPath[i + 1]
      );
      segments.push({
        start: points[i],
        end: points[i + 1],
        cumulativeStart: cumulative,
        lengthMeters: len,
      });
      cumulative += len;
    }

    return {
      decodedPoints: points,
      segmentMetrics: segments,
      totalPathMeters: cumulative,
    };
  }, [routeData, geometryLib]);

  const deliveryTier = useMemo(() => {
    if (!routeData) return null;
    return calculateDeliveryTier(routeData.distanceMeters);
  }, [routeData]);

  const isAddressGranular = useMemo(() => {
    if (!validationData) return false;
    const gran = validationData.verdict?.validationGranularity ?? '';
    return (
      gran === 'PREMISE' ||
      gran === 'SUB_PREMISE' ||
      gran === 'PREMISE_PROXIMITY' ||
      gran === 'BLOCK' ||
      gran === 'ROUTE'
    );
  }, [validationData]);

  const isDeliverable = useMemo(() => {
    return Boolean(
      insidePolygon &&
        deliveryTier?.eligibleByDistance &&
        validationData?.geocode?.location &&
        isAddressGranular
    );
  }, [insidePolygon, deliveryTier, validationData, isAddressGranular]);

  // Render/update Route Polyline on innerMap whenever routeData or eligibility changes
  useEffect(() => {
    const innerMap = mapRef.current?.innerMap;
    if (!innerMap) return;

    if (routePolylineRef.current) {
      routePolylineRef.current.setMap(null);
      routePolylineRef.current = null;
    }

    if (decodedPoints.length < 2) return;

    const polyline = new mapsLib.Polyline({
      path: decodedPoints,
      strokeColor: isDeliverable ? '#2563EB' : '#DC2626',
      strokeOpacity: isDeliverable ? 0.92 : 0.72,
      strokeWeight: isDeliverable ? 5 : 4,
      map: innerMap,
    });
    routePolylineRef.current = polyline;

    const bounds = new coreLib.LatLngBounds();
    bounds.extend(KITCHEN_HUB.coords);
    if (customerCoords) {
      bounds.extend(customerCoords);
    }
    for (const pt of decodedPoints) {
      bounds.extend(pt);
    }
    innerMap.fitBounds(bounds, { top: 56, right: 56, bottom: 72, left: 56 });
  }, [decodedPoints, isDeliverable, customerCoords, mapsLib, coreLib]);

  // Keep a stable initial position reference per route so React 19 never resets
  // courierMarkerRef.current.position during unrelated state re-renders.
  const initialCourierPosition = useMemo<LatLngPoint>(() => {
    if (decodedPoints.length > 0) {
      return decodedPoints[0];
    }
    return KITCHEN_HUB.coords;
  }, [decodedPoints]);

  // Smooth 60fps requestAnimationFrame courier animation along route polyline
  useEffect(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }

    if (!isSimulating || segmentMetrics.length === 0) {
      return;
    }

    let lastTimestamp: number | null = null;

    const tick = (timestamp: number) => {
      if (lastTimestamp === null) {
        lastTimestamp = timestamp;
      }
      const deltaMs = timestamp - lastTimestamp;
      lastTimestamp = timestamp;

      const nextProgress = Math.min(
        1,
        progressRef.current + deltaMs / SIMULATION_DURATION_MS
      );
      progressRef.current = nextProgress;

      const pos = interpolateAlongRoute(
        segmentMetrics,
        totalPathMeters,
        nextProgress
      );

      if (pos && courierMarkerRef.current) {
        courierMarkerRef.current.position = pos;
      }

      if (
        timestamp - lastUiSyncRef.current >= 100 ||
        nextProgress >= 1
      ) {
        lastUiSyncRef.current = timestamp;
        setCourierProgress(nextProgress);
      }

      if (nextProgress < 1) {
        rafIdRef.current = requestAnimationFrame(tick);
      } else {
        setIsSimulating(false);
        rafIdRef.current = null;
      }
    };

    rafIdRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
    };
  }, [isSimulating, segmentMetrics, totalPathMeters]);

  const validateAndPriceDelivery = useCallback(
    async (
      rawAddress: string,
      fallbackCoords?: LatLngPoint | null
    ) => {
      const trimmed = rawAddress.trim();
      if (!trimmed) {
        setApiError('Please enter a Chicago delivery address to validate.');
        return;
      }

      const seq = ++requestSeqRef.current;
      setIsProcessing(true);
      setApiError(null);
      setRouteError(null);
      setStaticImageError(false);
      setOrderPlaced(false);
      setIsSimulating(false);
      progressRef.current = 0;
      setCourierProgress(0);

      try {
        // 1. Validate address via server-side Address Validation API BFF
        const validateRes = await fetch('/api/address/validate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            addressLines: [trimmed],
            regionCode: 'US',
            enableUspsCass: true,
          }),
        });

        const validatePayload = (await validateRes.json()) as
          | AddressValidationResponseData
          | { error?: string };

        if (seq !== requestSeqRef.current) return;

        if (!validateRes.ok || !('verdict' in validatePayload)) {
          const errMsg =
            'error' in validatePayload && validatePayload.error
              ? validatePayload.error
              : `Address validation failed (HTTP ${validateRes.status}).`;
          setApiError(errMsg);
          setValidationData(null);

          if (!fallbackCoords) {
            setCustomerCoords(null);
            setInsidePolygon(null);
            setRouteData(null);
            setIsProcessing(false);
            return;
          }
        } else {
          setValidationData(validatePayload);
        }

        const resolvedCoords: LatLngPoint | null =
          'geocode' in validatePayload &&
          validatePayload.geocode?.location?.latitude !== undefined &&
          validatePayload.geocode?.location?.longitude !== undefined
            ? {
                lat: validatePayload.geocode.location.latitude,
                lng: validatePayload.geocode.location.longitude,
              }
            : fallbackCoords ?? null;

        if (!resolvedCoords) {
          setApiError(
            'Address could not be geocoded to delivery coordinates.'
          );
          setCustomerCoords(null);
          setInsidePolygon(null);
          setRouteData(null);
          setIsProcessing(false);
          return;
        }

        setCustomerCoords(resolvedCoords);

        // 2. Check Chicago delivery polygon containment via Maps Geometry Library
        const polygonInstance =
          zonePolygonRef.current ??
          new mapsLib.Polygon({ paths: DELIVERY_ZONE_POLYGON });
        const inZone = geometryLib.poly.containsLocation(
          resolvedCoords,
          polygonInstance
        );
        setInsidePolygon(inZone);

        // 3. Compute traffic-aware driving route via Routes API v2 BFF
        const routeRes = await fetch('/api/routes/compute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            origin: KITCHEN_HUB.coords,
            destination: resolvedCoords,
          }),
        });

        const routePayload = (await routeRes.json()) as
          | ComputedRouteData
          | { error?: string };

        if (seq !== requestSeqRef.current) return;

        if (!routeRes.ok || !('encodedPolyline' in routePayload)) {
          const errMsg =
            'error' in routePayload && routePayload.error
              ? routePayload.error
              : `Routes API failed (HTTP ${routeRes.status}).`;
          setRouteError(errMsg);
          setRouteData(null);
        } else {
          setRouteData(routePayload);
          const tier = calculateDeliveryTier(routePayload.distanceMeters);
          const canDeliver = inZone && tier.eligibleByDistance;
          if (canDeliver) {
            // Auto-start live courier simulation for eligible deliveries
            setIsSimulating(true);
          }
        }
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        setApiError(
          err instanceof Error ? err.message : 'Unexpected checkout error.'
        );
      } finally {
        if (seq === requestSeqRef.current) {
          setIsProcessing(false);
        }
      }
    },
    [geometryLib, mapsLib]
  );

  // Run initial seed validation for 401 N Michigan Ave on first client mount
  useEffect(() => {
    if (didSeedRef.current) return;
    didSeedRef.current = true;
    void validateAndPriceDelivery(SEED_CUSTOMER_ADDRESS);
  }, [validateAndPriceDelivery]);

  // Handle PlaceAutocompleteElement selection (gmp-select)
  const handlePlaceSelect = useCallback(
    async (
      event: google.maps.places.PlaceAutocompleteElementEventMap['gmp-select']
    ) => {
      try {
        const place = event.placePrediction.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location'],
        });

        const selectedText =
          place.formattedAddress || place.displayName || addressQuery;
        setAddressQuery(selectedText);
        if (autocompleteRef.current) {
          autocompleteRef.current.value = selectedText;
        }

        const fallbackLoc = place.location
          ? { lat: place.location.lat(), lng: place.location.lng() }
          : null;

        await validateAndPriceDelivery(selectedText, fallbackLoc);
      } catch (err) {
        setApiError(
          err instanceof Error
            ? err.message
            : 'Unable to fetch selected place details.'
        );
      }
    },
    [addressQuery, validateAndPriceDelivery]
  );

  const handleValidateClick = useCallback(() => {
    const domValue = autocompleteRef.current?.value;
    const textToValidate =
      typeof domValue === 'string' && domValue.trim()
        ? domValue.trim()
        : addressQuery;
    setAddressQuery(textToValidate);
    void validateAndPriceDelivery(textToValidate);
  }, [addressQuery, validateAndPriceDelivery]);

  const handlePresetClick = useCallback(
    (presetAddress: string) => {
      setAddressQuery(presetAddress);
      if (autocompleteRef.current) {
        autocompleteRef.current.value = presetAddress;
      }
      void validateAndPriceDelivery(presetAddress);
    },
    [validateAndPriceDelivery]
  );

  const handlePlaceOrder = useCallback(() => {
    if (!isDeliverable || !routeData) return;
    const nextOrderNum = 4830 + Math.floor(Math.random() * 900);
    setOrderId(`CHI-${nextOrderNum}`);
    setOrderPlaced(true);
    progressRef.current = 0;
    setCourierProgress(0);
    if (courierMarkerRef.current && decodedPoints.length > 0) {
      courierMarkerRef.current.position = decodedPoints[0];
    }
    setIsSimulating(true);
  }, [isDeliverable, routeData, decodedPoints]);

  const handleToggleSimulation = useCallback(() => {
    if (!routeData || !isDeliverable) return;
    if (progressRef.current >= 1) {
      progressRef.current = 0;
      setCourierProgress(0);
      if (courierMarkerRef.current && decodedPoints.length > 0) {
        courierMarkerRef.current.position = decodedPoints[0];
      }
      setIsSimulating(true);
      return;
    }
    setIsSimulating((prev) => !prev);
  }, [routeData, isDeliverable, decodedPoints]);

  const handleKitchenMarkerClick = useCallback(() => {
    const innerMap = mapRef.current?.innerMap;
    const infoWindow = infoWindowRef.current;
    if (!innerMap || !infoWindow) return;
    infoWindow.setContent(
      `<div style="font-family:system-ui,sans-serif;padding:4px 2px;color:#0f172a;">
        <strong>${KITCHEN_HUB.name}</strong><br/>
        <span style="font-size:12px;color:#475569;">${KITCHEN_HUB.address}</span>
      </div>`
    );
    infoWindow.setPosition(KITCHEN_HUB.coords);
    infoWindow.open({ map: innerMap });
  }, []);

  const handleCustomerMarkerClick = useCallback(() => {
    const innerMap = mapRef.current?.innerMap;
    const infoWindow = infoWindowRef.current;
    if (!innerMap || !infoWindow || !customerCoords) return;
    const label =
      validationData?.address?.formattedAddress || addressQuery;
    infoWindow.setContent(
      `<div style="font-family:system-ui,sans-serif;padding:4px 2px;color:#0f172a;">
        <strong>Drop-Off Destination</strong><br/>
        <span style="font-size:12px;color:#475569;">${label}</span>
      </div>`
    );
    infoWindow.setPosition(customerCoords);
    infoWindow.open({ map: innerMap });
  }, [customerCoords, validationData, addressQuery]);

  // Static receipt map proxy URL
  const staticReceiptUrl = useMemo(() => {
    if (!customerCoords) return null;
    const params = new URLSearchParams({
      originLat: KITCHEN_HUB.coords.lat.toFixed(6),
      originLng: KITCHEN_HUB.coords.lng.toFixed(6),
      destLat: customerCoords.lat.toFixed(6),
      destLng: customerCoords.lng.toFixed(6),
      size: '560x260',
    });
    if (routeData?.encodedPolyline) {
      params.set('encodedPolyline', routeData.encodedPolyline);
    }
    return `/api/maps/static-receipt?${params.toString()}`;
  }, [customerCoords, routeData]);

  // Courier live stage & active navigation instruction
  const courierStatus = useMemo(() => {
    if (!routeData || !isDeliverable) {
      return {
        stage: 'Awaiting Eligible Order',
        remainingSeconds: 0,
        remainingMeters: 0,
        currentStep: 'Validate an address inside the 8 km Chicago zone.',
      };
    }

    const pct = courierProgress;
    const remainingSeconds = Math.max(
      0,
      Math.round(routeData.durationSeconds * (1 - pct))
    );
    const remainingMeters = Math.max(
      0,
      Math.round(routeData.distanceMeters * (1 - pct))
    );

    let stage = 'Picked Up • En Route';
    if (pct === 0 && !isSimulating) {
      stage = 'Ready for Dispatch';
    } else if (pct > 0 && pct < 0.15) {
      stage = 'Departing Fulton Market Hub';
    } else if (pct >= 0.15 && pct < 0.85) {
      stage = 'Courier En Route';
    } else if (pct >= 0.85 && pct < 1) {
      stage = 'Arriving at Drop-Off';
    } else if (pct >= 1) {
      stage = 'Delivered';
    }

    const steps = routeData.steps;
    let currentStep = 'Following optimal Chicago street route';
    if (steps.length > 0) {
      const idx = Math.min(
        steps.length - 1,
        Math.floor(pct * steps.length)
      );
      currentStep = steps[idx].instruction;
    }

    return {
      stage,
      remainingSeconds,
      remainingMeters,
      currentStep,
    };
  }, [routeData, isDeliverable, courierProgress, isSimulating]);

  const deliveryFee = isDeliverable && deliveryTier?.fee ? deliveryTier.fee : 0;
  const orderTotal = CART_SUBTOTAL + CART_TAX + deliveryFee;

  const eligibilitySummary = useMemo(() => {
    if (isProcessing) {
      return {
        tone: 'neutral',
        text: 'Validating address & zone...',
      };
    }
    if (insidePolygon === null || !routeData) {
      return {
        tone: 'neutral',
        text: 'Enter Chicago address',
      };
    }
    if (isDeliverable) {
      return {
        tone: 'success',
        text: 'Deliverable • Inside Zone & ≤ 8 km',
      };
    }
    const reasons: string[] = [];
    if (!insidePolygon) reasons.push('Outside polygon zone');
    if (routeData.distanceMeters > MAX_ROAD_DISTANCE_METERS) {
      reasons.push(
        `${formatDistanceKm(routeData.distanceMeters)} > 8.0 km cap`
      );
    }
    if (!isAddressGranular) {
      reasons.push('Low address granularity');
    }
    return {
      tone: 'danger',
      text: `Ineligible • ${reasons.join(' • ') || 'Outside delivery area'}`,
    };
  }, [
    isProcessing,
    insidePolygon,
    routeData,
    isDeliverable,
    isAddressGranular,
  ]);

  const verdict = validationData?.verdict;
  const usps = validationData?.uspsData;
  const meta = validationData?.metadata;

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="top-bar-brand">
          <span className="brand-dot" aria-hidden="true" />
          <div>
            <h1>Fulton Market Express</h1>
            <p className="brand-subtitle">
              On-Demand Delivery Checkout, Zone Validation &amp; Live Tracker
            </p>
          </div>
        </div>
        <div className="top-bar-meta">
          <span className="hub-badge">
            🍳 {KITCHEN_HUB.shortName} (41.8868, -87.6486)
          </span>
          <span
            className={`status-pill status-${eligibilitySummary.tone}`}
            aria-live="polite"
          >
            {isSimulating
              ? `🛵 ${courierStatus.stage} • ${Math.round(courierProgress * 100)}%`
              : eligibilitySummary.text}
          </span>
        </div>
      </header>

      <div className="workspace-split">
        <aside className="sidebar-panel">
          {/* Card 1: Checkout Address Autocomplete & Address Validation */}
          <section className="card" aria-labelledby="checkout-heading">
            <div className="card-header">
              <span className="step-chip">1</span>
              <h2 id="checkout-heading">Checkout Address &amp; Zone Check</h2>
            </div>

            <label
              htmlFor="checkout-address-autocomplete"
              className="field-label"
            >
              Delivery Street Address (Places Autocomplete)
            </label>
            <div className="autocomplete-row">
              <div className="autocomplete-wrapper">
                <gmp-place-autocomplete
                  ref={autocompleteRef}
                  id="checkout-address-autocomplete"
                  value={addressQuery}
                  placeholder="Enter Chicago street address..."
                  includedRegionCodes={US_REGION_CODES}
                  locationBias={CHICAGO_LOCATION_BIAS}
                  internalUsageAttributionIds={ATTRIBUTION_IDS}
                  style={{ colorScheme: 'light' }}
                  ongmp-select={handlePlaceSelect}
                />
              </div>
              <button
                id="validate-address-btn"
                type="button"
                className="btn-primary"
                onClick={handleValidateClick}
                disabled={isProcessing}
              >
                {isProcessing ? 'Checking...' : 'Validate'}
              </button>
            </div>

            <div className="preset-row">
              <button
                id="preset-address-in-zone-btn"
                type="button"
                className="btn-chip"
                onClick={() => handlePresetClick(PRESET_ADDRESSES.inZone.address)}
                disabled={isProcessing}
              >
                ✓ {PRESET_ADDRESSES.inZone.label}
              </button>
              <button
                id="preset-address-out-of-zone-btn"
                type="button"
                className="btn-chip btn-chip-warn"
                onClick={() =>
                  handlePresetClick(PRESET_ADDRESSES.outOfZone.address)
                }
                disabled={isProcessing}
              >
                ✕ {PRESET_ADDRESSES.outOfZone.label}
              </button>
            </div>

            <div
              id="zone-eligibility-badge"
              className={`eligibility-banner eligibility-${eligibilitySummary.tone}`}
              role="status"
            >
              <strong>{eligibilitySummary.text}</strong>
              {customerCoords && (
                <span className="coords-caption">
                  Drop-off: {customerCoords.lat.toFixed(5)},{' '}
                  {customerCoords.lng.toFixed(5)}
                </span>
              )}
            </div>

            {apiError && (
              <div className="error-alert" role="alert">
                {apiError}
              </div>
            )}

            <div id="validation-status-panel" className="validation-panel">
              <div className="panel-subheader">
                <span>Address Validation API Verdict</span>
                {validationData?.geocode?.plusCode?.globalCode && (
                  <span className="mono-tag">
                    {validationData.geocode.plusCode.globalCode}
                  </span>
                )}
              </div>

              {validationData ? (
                <>
                  <p className="standardized-address">
                    {validationData.address?.formattedAddress || addressQuery}
                  </p>
                  <div className="verdict-grid">
                    <div className="verdict-cell">
                      <span className="cell-label">Validation Granularity</span>
                      <span className="cell-value">
                        {verdict?.validationGranularity || 'UNKNOWN'}
                      </span>
                    </div>
                    <div className="verdict-cell">
                      <span className="cell-label">Geocode Granularity</span>
                      <span className="cell-value">
                        {verdict?.geocodeGranularity || 'UNKNOWN'}
                      </span>
                    </div>
                    <div className="verdict-cell">
                      <span className="cell-label">Address Complete</span>
                      <span
                        className={`cell-value ${
                          verdict?.addressComplete ? 'text-ok' : 'text-warn'
                        }`}
                      >
                        {verdict?.addressComplete ? 'Yes (Complete)' : 'Incomplete'}
                      </span>
                    </div>
                    <div className="verdict-cell">
                      <span className="cell-label">Property Type</span>
                      <span className="cell-value">
                        {meta?.poBox
                          ? 'PO Box'
                          : meta?.residential
                          ? 'Residential'
                          : meta?.business
                          ? 'Commercial / Business'
                          : 'Verified Premise'}
                      </span>
                    </div>
                  </div>

                  <div className="flags-row">
                    <span
                      className={`flag-pill ${
                        verdict?.hasUnconfirmedComponents
                          ? 'flag-warn'
                          : 'flag-ok'
                      }`}
                    >
                      Unconfirmed:{' '}
                      {verdict?.hasUnconfirmedComponents ? 'Yes' : 'No'}
                    </span>
                    <span
                      className={`flag-pill ${
                        verdict?.hasInferredComponents
                          ? 'flag-info'
                          : 'flag-neutral'
                      }`}
                    >
                      Inferred: {verdict?.hasInferredComponents ? 'Yes' : 'No'}
                    </span>
                    <span
                      className={`flag-pill ${
                        verdict?.hasReplacedComponents
                          ? 'flag-info'
                          : 'flag-neutral'
                      }`}
                    >
                      Replaced: {verdict?.hasReplacedComponents ? 'Yes' : 'No'}
                    </span>
                  </div>

                  {usps && (
                    <div className="usps-box">
                      <div className="usps-title">USPS CASS / DPV Deliverability</div>
                      <div className="usps-detail">
                        <span>
                          {usps.standardizedAddress?.firstAddressLine}{' '}
                          {usps.standardizedAddress?.cityStateZipAddressLine}
                        </span>
                        <span className="mono-tag">
                          DPV: {usps.dpvConfirmation || 'N/A'} • Route:{' '}
                          {usps.carrierRoute || 'N/A'}
                          {usps.county ? ` • ${usps.county}` : ''}
                        </span>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <p className="muted-note">
                  {isProcessing
                    ? 'Querying Address Validation API...'
                    : 'Validate an address to inspect granularity and USPS deliverability.'}
                </p>
              )}
            </div>
          </section>

          {/* Card 2: Tiered Delivery Pricing, ETA & Courier Dispatch */}
          <section className="card" aria-labelledby="routing-heading">
            <div className="card-header">
              <span className="step-chip">2</span>
              <h2 id="routing-heading">Delivery Pricing, ETA &amp; Dispatch</h2>
            </div>

            {routeError && (
              <div className="error-alert" role="alert">
                {routeError}
              </div>
            )}

            <div id="delivery-fee-eta-summary" className="metrics-grid">
              <div className="metric-box">
                <span className="metric-label">Road Distance</span>
                <strong className="metric-value">
                  {routeData ? formatDistanceKm(routeData.distanceMeters) : '--'}
                </strong>
                <span className="metric-sub">
                  {routeData
                    ? routeData.distanceMeters <= MAX_ROAD_DISTANCE_METERS
                      ? 'Within 8.0 km cap'
                      : 'Exceeds 8.0 km cap'
                    : 'Routes API v2'}
                </span>
              </div>
              <div className="metric-box">
                <span className="metric-label">Traffic-Aware ETA</span>
                <strong className="metric-value">
                  {routeData
                    ? formatDurationMinutes(routeData.durationSeconds)
                    : '--'}
                </strong>
                <span className="metric-sub">
                  {routeData
                    ? `Est. ${formatEtaClock(routeData.durationSeconds)}`
                    : 'Live traffic'}
                </span>
              </div>
              <div className="metric-box">
                <span className="metric-label">Delivery Fee</span>
                <strong className="metric-value">
                  {isDeliverable && deliveryTier?.fee
                    ? formatCurrency(deliveryTier.fee)
                    : routeData
                    ? 'N/A'
                    : '--'}
                </strong>
                <span className="metric-sub">
                  {deliveryTier ? deliveryTier.tierLabel : 'Tiered pricing'}
                </span>
              </div>
              <div className="metric-box">
                <span className="metric-label">Polygon Zone</span>
                <strong
                  className={`metric-value ${
                    insidePolygon === true
                      ? 'text-ok'
                      : insidePolygon === false
                      ? 'text-danger'
                      : ''
                  }`}
                >
                  {insidePolygon === true
                    ? 'Inside'
                    : insidePolygon === false
                    ? 'Outside'
                    : '--'}
                </strong>
                <span className="metric-sub">Fulton Market Coverage</span>
              </div>
            </div>

            <div className="tier-legend-row">
              <span>Tiered Rates:</span>
              <span>≤ 3 km: $2.99</span>
              <span>≤ 5.5 km: $4.99</span>
              <span>≤ 8 km: $6.99</span>
            </div>

            <div className="action-row">
              <button
                id="place-order-btn"
                type="button"
                className="btn-primary btn-full"
                onClick={handlePlaceOrder}
                disabled={!isDeliverable || !routeData || isProcessing}
              >
                {orderPlaced
                  ? `Order #${orderId} Dispatched • Re-Dispatch`
                  : 'Place Order & Dispatch Courier'}
              </button>
              <button
                id="courier-simulation-toggle-btn"
                type="button"
                className="btn-secondary"
                onClick={handleToggleSimulation}
                disabled={!isDeliverable || !routeData || isProcessing}
              >
                {courierProgress >= 1
                  ? 'Replay Courier'
                  : isSimulating
                  ? 'Pause Courier'
                  : 'Resume Courier'}
              </button>
            </div>

            <div id="courier-progress-panel" className="courier-panel">
              <div className="courier-header">
                <span className="courier-stage">
                  🛵 {courierStatus.stage}
                </span>
                <span className="courier-pct">
                  {Math.round(courierProgress * 100)}%
                </span>
              </div>
              <div
                className="progress-track"
                role="progressbar"
                aria-valuenow={Math.round(courierProgress * 100)}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="progress-fill"
                  style={{ width: `${Math.round(courierProgress * 100)}%` }}
                />
              </div>
              <div className="courier-meta">
                <span>
                  Remaining:{' '}
                  {routeData
                    ? `${formatDistanceKm(courierStatus.remainingMeters)} • ${formatDurationMinutes(courierStatus.remainingSeconds)}`
                    : '--'}
                </span>
                <span className="step-instruction">
                  Next: {courierStatus.currentStep}
                </span>
              </div>
            </div>
          </section>

          {/* Card 3: Order Receipt Card with Maps Static API Preview */}
          <section
            id="order-receipt-card"
            className="card"
            aria-labelledby="receipt-heading"
          >
            <div className="card-header">
              <span className="step-chip">3</span>
              <h2 id="receipt-heading">Order Receipt &amp; Route Summary</h2>
              <span className="order-id-pill">#{orderId}</span>
            </div>

            <div className="receipt-static-map-frame">
              {staticReceiptUrl && !staticImageError ? (
                <img
                  id="static-receipt-map-img"
                  src={staticReceiptUrl}
                  alt={`Static route summary map from ${KITCHEN_HUB.shortName} to ${
                    validationData?.address?.formattedAddress || addressQuery
                  }`}
                  className="static-receipt-img"
                  onError={() => setStaticImageError(true)}
                />
              ) : (
                <div className="static-map-fallback">
                  {staticImageError
                    ? 'Static route preview unavailable (ensure Maps Static API is enabled on your API key).'
                    : 'Validating address to generate static route summary map...'}
                </div>
              )}
            </div>

            <div className="receipt-address-line">
              <span>Deliver to:</span>
              <strong>
                {validationData?.address?.formattedAddress || addressQuery}
              </strong>
            </div>

            <ul className="receipt-items">
              {SAMPLE_CART_ITEMS.map((item) => (
                <li key={item.id} className="receipt-item-row">
                  <span>
                    <span className="item-qty">{item.quantity}×</span>{' '}
                    {item.name}
                    <span className="item-cat">{item.category}</span>
                  </span>
                  <span>{formatCurrency(item.unitPrice * item.quantity)}</span>
                </li>
              ))}
            </ul>

            <div className="receipt-totals">
              <div className="receipt-total-row">
                <span>Subtotal</span>
                <span>{formatCurrency(CART_SUBTOTAL)}</span>
              </div>
              <div className="receipt-total-row">
                <span>Chicago Tax (10.25%)</span>
                <span>{formatCurrency(CART_TAX)}</span>
              </div>
              <div className="receipt-total-row">
                <span>Delivery Fee ({deliveryTier?.tierLabel || 'Pending'})</span>
                <span>
                  {isDeliverable && deliveryTier?.fee
                    ? formatCurrency(deliveryTier.fee)
                    : 'Ineligible'}
                </span>
              </div>
              <div className="receipt-total-row receipt-grand-total">
                <span>Estimated Total</span>
                <span>{formatCurrency(orderTotal)}</span>
              </div>
            </div>
          </section>
        </aside>

        {/* Right Full-Height Interactive Map Panel */}
        <main className="map-panel" aria-label="Live Chicago order tracking map">
          <div className="map-overlay-legend">
            <div className="legend-item">
              <span className="legend-swatch swatch-kitchen" />
              <span>Kitchen Hub</span>
            </div>
            <div className="legend-item">
              <span className="legend-swatch swatch-customer" />
              <span>Customer Drop-Off</span>
            </div>
            <div className="legend-item">
              <span className="legend-swatch swatch-courier" />
              <span>Live Courier</span>
            </div>
            <div className="legend-item">
              <span className="legend-swatch swatch-zone" />
              <span>Delivery Zone</span>
            </div>
            <div className="legend-item">
              <span className="legend-swatch swatch-route" />
              <span>Routes API Path</span>
            </div>
          </div>

          {routeData && (
            <div className="map-eta-floating-card">
              <div className="floating-eta-main">
                <span className="floating-eta-label">
                  {isDeliverable ? 'Live ETA' : 'Outside Zone'}
                </span>
                <strong className="floating-eta-value">
                  {isDeliverable
                    ? formatDurationMinutes(courierStatus.remainingSeconds)
                    : formatDistanceKm(routeData.distanceMeters)}
                </strong>
              </div>
              <div className="floating-eta-sub">
                <span>{formatDistanceKm(routeData.distanceMeters)}</span>
                <span>•</span>
                <span>
                  {isDeliverable && deliveryTier?.fee
                    ? `${formatCurrency(deliveryTier.fee)} fee`
                    : 'Cap: 8.0 km'}
                </span>
              </div>
            </div>
          )}

          <gmp-map
            ref={mapRef}
            id="live-tracking-map"
            center={INITIAL_MAP_CENTER}
            zoom={INITIAL_MAP_ZOOM}
            mapId="DEMO_MAP_ID"
            internalUsageAttributionIds={ATTRIBUTION_IDS}
            style={{ width: '100%', height: '100%' }}
          >
            <gmp-advanced-marker
              position={KITCHEN_HUB.coords}
              title={KITCHEN_HUB.name}
              gmpClickable
              ongmp-click={handleKitchenMarkerClick}
            >
              <div className="marker-pin marker-kitchen">
                <span aria-hidden="true">🍳</span>
                <span>Kitchen Hub</span>
              </div>
            </gmp-advanced-marker>

            {customerCoords && (
              <gmp-advanced-marker
                position={customerCoords}
                title="Customer Drop-Off"
                gmpClickable
                ongmp-click={handleCustomerMarkerClick}
              >
                <div
                  className={`marker-pin ${
                    isDeliverable ? 'marker-customer' : 'marker-out-of-zone'
                  }`}
                >
                  <span aria-hidden="true">
                    {isDeliverable ? '📍' : '⚠️'}
                  </span>
                  <span>{isDeliverable ? 'Drop-Off' : 'Out of Zone'}</span>
                </div>
              </gmp-advanced-marker>
            )}

            {isDeliverable && decodedPoints.length >= 2 && (
              <gmp-advanced-marker
                ref={courierMarkerRef}
                position={initialCourierPosition}
                title="Live Delivery Courier"
                zIndex={90}
              >
                <div className="marker-pin marker-courier">
                  <span aria-hidden="true">🛵</span>
                  <span>Courier</span>
                </div>
              </gmp-advanced-marker>
            )}
          </gmp-map>
        </main>
      </div>
    </div>
  );
}

export function DeliveryTrackerApp({ hasApiKey }: { hasApiKey: boolean }) {
  if (!hasApiKey) {
    return (
      <div className="missing-key-screen">
        <div className="missing-key-card">
          <h1>Google Maps API Key Required</h1>
          <p>
            Configure <code>NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code> in{' '}
            <code>.env.local</code> to launch the Chicago On-Demand Delivery
            Checkout &amp; Live Tracker.
          </p>
          <p className="muted-note">
            Need a free prototyping key? Visit{' '}
            <a
              href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
              target="_blank"
              rel="noreferrer"
            >
              Google Maps Demo Key
            </a>{' '}
            (no credit card needed), copy <code>.env.example</code> to{' '}
            <code>.env.local</code>, and restart the Next.js server.
          </p>
        </div>
      </div>
    );
  }

  return (
    <MapsErrorBoundary>
      <MapsLibraryLoader
        libraries={MAPS_LIBRARIES}
        fallback={<MapLoadingFallback />}
      >
        <DeliveryWorkspace />
      </MapsLibraryLoader>
    </MapsErrorBoundary>
  );
}
