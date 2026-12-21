import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider, useMapsLibrary } from '@vis.gl/react-google-maps';
import { KeyRound, ShieldAlert, Store } from 'lucide-react';
import { CheckoutAddressForm } from './components/CheckoutAddressForm';
import { DeliveryDispatchPanel } from './components/DeliveryDispatchPanel';
import { LiveTrackingMap } from './components/LiveTrackingMap';
import { OrderReceiptCard } from './components/OrderReceiptCard';
import {
  CHICAGO_DELIVERY_ZONE_POLYGON,
  INITIAL_BASKET_ITEMS,
  KITCHEN_HUB,
  SEED_CUSTOMER_ADDRESS,
  USAGE_ATTRIBUTION_ID,
} from './constants/chicagoDelivery';
import type {
  ComputedDeliveryRoute,
  CourierState,
  DeliveryTierInfo,
  LatLngPoint,
  RouteStepPreview,
  ValidationVerdictSummary,
  ZoneEligibilityResult,
} from './types/delivery';
import {
  buildPolylineMetrics,
  calculateTieredDeliveryFee,
  computeTotalEtaMinutes,
  deriveOrderStage,
  evaluateZoneEligibility,
  interpolateAlongPolyline,
  parseValidationResult,
  toLatLngLiteral,
} from './utils/geo';

const COURIER_SIMULATION_DURATION_MS = 22000;

function createInitialCourierState(): CourierState {
  return {
    stage: 'checkout',
    isRunning: false,
    progress: 0,
    position: KITCHEN_HUB.location,
    headingDeg: 90,
    remainingKm: 0,
    remainingMinutes: 0,
    orderNumber: null,
    placedAtIso: null,
  };
}

function DeliveryWorkspace({ apiKey }: { apiKey: string }) {
  const addressValidationLib = useMapsLibrary('addressValidation');
  const routesLib = useMapsLibrary('routes');
  const geometryLib = useMapsLibrary('geometry');
  const coreLib = useMapsLibrary('core');
  const mapsLib = useMapsLibrary('maps');

  const libsReady = Boolean(
    addressValidationLib && routesLib && geometryLib && coreLib && mapsLib
  );

  const [addressInput, setAddressInput] = useState<string>(SEED_CUSTOMER_ADDRESS);
  const [isValidating, setIsValidating] = useState<boolean>(false);
  const [isRouting, setIsRouting] = useState<boolean>(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);

  const [verdict, setVerdict] = useState<ValidationVerdictSummary | null>(null);
  const [route, setRoute] = useState<ComputedDeliveryRoute | null>(null);
  const [tier, setTier] = useState<DeliveryTierInfo | null>(null);
  const [insidePolygon, setInsidePolygon] = useState<boolean>(false);
  const [courier, setCourier] = useState<CourierState>(createInitialCourierState);

  const zonePolygonRef = useRef<google.maps.Polygon | null>(null);
  const inFlightRef = useRef<{ key: string; promise: Promise<void> } | null>(null);
  const lastSettledKeyRef = useRef<string>('');
  const requestSeqRef = useRef<number>(0);

  useEffect(() => {
    if (!mapsLib) return;
    if (!zonePolygonRef.current) {
      zonePolygonRef.current = new mapsLib.Polygon({
        paths: CHICAGO_DELIVERY_ZONE_POLYGON,
      });
    }
  }, [mapsLib]);

  const eligibility: ZoneEligibilityResult = useMemo(
    () =>
      evaluateZoneEligibility(
        verdict,
        insidePolygon,
        route ? route.distanceKm : null
      ),
    [verdict, insidePolygon, route]
  );

  const polylineMetrics = useMemo(
    () => buildPolylineMetrics(route?.path ?? []),
    [route]
  );

  const runValidationAndRouting = useCallback(
    async (
      rawAddress: string,
      autocompleteElement?: google.maps.places.PlaceAutocompleteElement
    ) => {
      const trimmed = rawAddress.trim();
      if (!trimmed || !addressValidationLib || !routesLib || !geometryLib || !coreLib || !mapsLib) {
        return;
      }

      const requestKey = trimmed.toLowerCase();
      if (inFlightRef.current?.key === requestKey) {
        await inFlightRef.current.promise;
        return;
      }

      const seq = ++requestSeqRef.current;
      setIsValidating(true);
      setIsRouting(true);
      setValidationError(null);
      setRouteError(null);

      const workPromise = (async () => {
        try {
          const validationRequest: google.maps.addressValidation.AddressValidationRequest =
            {
              address: {
                addressLines: [trimmed],
                regionCode: 'US',
                languageCode: 'en',
              },
              uspsCASSEnabled: true,
              internalUsageAttributionIds: [USAGE_ATTRIBUTION_ID],
              ...(autocompleteElement
                ? { placeAutocompleteElement: autocompleteElement }
                : {}),
            };

          const validationResponse =
            await addressValidationLib.AddressValidation.fetchAddressValidation(
              validationRequest
            );

          if (seq !== requestSeqRef.current) return;

          const parsedVerdict = parseValidationResult(validationResponse);
          if (!parsedVerdict) {
            setVerdict(null);
            setRoute(null);
            setTier(null);
            setInsidePolygon(false);
            setValidationError(
              'Address Validation did not return a geocodable coordinate. Please enter a more specific Chicago street address.'
            );
            return;
          }

          setVerdict(parsedVerdict);
          setIsValidating(false);

          const polygon =
            zonePolygonRef.current ??
            new mapsLib.Polygon({ paths: CHICAGO_DELIVERY_ZONE_POLYGON });
          zonePolygonRef.current = polygon;

          const dropoffLatLng = new coreLib.LatLng(
            parsedVerdict.location.lat,
            parsedVerdict.location.lng
          );
          const isInside = geometryLib.poly.containsLocation(
            dropoffLatLng,
            polygon
          );
          setInsidePolygon(isInside);

          const { routes } = await routesLib.Route.computeRoutes({
            origin: KITCHEN_HUB.location,
            destination: parsedVerdict.location,
            travelMode: 'DRIVING',
            routingPreference: 'TRAFFIC_AWARE',
            fields: [
              'distanceMeters',
              'durationMillis',
              'staticDurationMillis',
              'path',
              'legs',
              'localizedValues',
            ],
            internalUsageAttributionIds: [USAGE_ATTRIBUTION_ID],
          });

          if (seq !== requestSeqRef.current) return;

          const primaryRoute = routes?.[0];
          if (!primaryRoute) {
            setRoute(null);
            setTier(null);
            setRouteError('Routes API could not compute a driving route to this destination.');
            return;
          }

          const distanceMeters = primaryRoute.distanceMeters ?? 0;
          const distanceKm = distanceMeters / 1000;
          const durationMillis = primaryRoute.durationMillis ?? 0;
          const staticDurationMillis = primaryRoute.staticDurationMillis ?? durationMillis;
          const durationSeconds = Math.max(60, Math.round(durationMillis / 1000));
          const staticDurationSeconds = Math.max(
            60,
            Math.round(staticDurationMillis / 1000)
          );
          const durationMinutes = Math.max(1, Math.round(durationSeconds / 60));
          const totalEtaMinutes = computeTotalEtaMinutes(durationMinutes);

          const rawPath: LatLngPoint[] = (primaryRoute.path ?? []).map((pt) =>
            toLatLngLiteral(pt)
          );
          const path =
            rawPath.length >= 2
              ? rawPath
              : [KITCHEN_HUB.location, parsedVerdict.location];

          const encodedPolyline = geometryLib.encoding.encodePath(
            path.map((pt) => new coreLib.LatLng(pt.lat, pt.lng))
          );

          const steps: RouteStepPreview[] = [];
          const firstLeg = primaryRoute.legs?.[0];
          if (firstLeg?.steps) {
            for (const step of firstLeg.steps) {
              if (step.instructions) {
                steps.push({
                  instructions: step.instructions.replace(/\s+/g, ' ').trim(),
                  distanceText: step.localizedValues?.distance ?? '',
                  durationText: step.localizedValues?.staticDuration ?? '',
                });
              }
            }
          }

          const computedRoute: ComputedDeliveryRoute = {
            distanceMeters,
            distanceKm,
            durationSeconds,
            staticDurationSeconds,
            durationMinutes,
            totalEtaMinutes,
            localizedDistance: primaryRoute.localizedValues?.distance ?? null,
            localizedDuration: primaryRoute.localizedValues?.duration ?? null,
            path,
            encodedPolyline,
            steps,
          };

          const computedTier = calculateTieredDeliveryFee(distanceKm);
          const metrics = buildPolylineMetrics(path);
          const initialPose = interpolateAlongPolyline(path, metrics, 0);

          setRoute(computedRoute);
          setTier(computedTier);
          setCourier({
            stage: 'checkout',
            isRunning: false,
            progress: 0,
            position: initialPose.position,
            headingDeg: initialPose.headingDeg,
            remainingKm: distanceKm,
            remainingMinutes: totalEtaMinutes,
            orderNumber: null,
            placedAtIso: null,
          });
          lastSettledKeyRef.current = requestKey;
        } catch (err: unknown) {
          if (seq !== requestSeqRef.current) return;
          const message =
            err instanceof Error
              ? err.message
              : 'Unable to validate address or compute route.';
          setValidationError(message);
          lastSettledKeyRef.current = requestKey;
        } finally {
          if (seq === requestSeqRef.current) {
            setIsValidating(false);
            setIsRouting(false);
          }
          if (inFlightRef.current?.key === requestKey) {
            inFlightRef.current = null;
          }
        }
      })();

      inFlightRef.current = { key: requestKey, promise: workPromise };
      await workPromise;
    },
    [addressValidationLib, routesLib, geometryLib, coreLib, mapsLib]
  );

  useEffect(() => {
    if (!libsReady) return;
    if (lastSettledKeyRef.current !== '' || inFlightRef.current) return;
    void runValidationAndRouting(SEED_CUSTOMER_ADDRESS);
  }, [libsReady, runValidationAndRouting]);

  useEffect(() => {
    if (!courier.isRunning || !route || route.path.length < 2 || !eligibility.eligible) {
      return;
    }

    let rafId = 0;
    let lastTimestamp: number | null = null;

    const tick = (timestamp: number) => {
      if (lastTimestamp === null) {
        lastTimestamp = timestamp;
      }
      const deltaMs = timestamp - lastTimestamp;
      lastTimestamp = timestamp;

      setCourier((prev) => {
        if (!prev.isRunning) return prev;
        const nextProgress = Math.min(
          1,
          prev.progress + deltaMs / COURIER_SIMULATION_DURATION_MS
        );
        const pose = interpolateAlongPolyline(
          route.path,
          polylineMetrics,
          nextProgress
        );
        const remainingKm = Math.max(0, route.distanceKm * (1 - nextProgress));
        const remainingMinutes =
          nextProgress >= 1
            ? 0
            : Math.max(1, Math.ceil(route.totalEtaMinutes * (1 - nextProgress)));
        const stage = deriveOrderStage(nextProgress, true);

        return {
          ...prev,
          stage,
          isRunning: nextProgress < 1,
          progress: nextProgress,
          position: pose.position,
          headingDeg: pose.headingDeg,
          remainingKm,
          remainingMinutes,
        };
      });

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [courier.isRunning, route, polylineMetrics, eligibility.eligible]);

  const handlePlaceOrder = useCallback(() => {
    if (!route || !eligibility.eligible) return;
    const pose = interpolateAlongPolyline(route.path, polylineMetrics, 0);
    const randomOrderCode = `FM-${Math.floor(1000 + Math.random() * 9000)}`;
    setCourier({
      stage: 'preparing',
      isRunning: true,
      progress: 0,
      position: pose.position,
      headingDeg: pose.headingDeg,
      remainingKm: route.distanceKm,
      remainingMinutes: route.totalEtaMinutes,
      orderNumber: randomOrderCode,
      placedAtIso: new Date().toISOString(),
    });
  }, [route, polylineMetrics, eligibility.eligible]);

  const handleToggleCourierSimulation = useCallback(() => {
    if (!route || !eligibility.eligible) return;
    setCourier((prev) => {
      if (prev.progress >= 1) {
        const pose = interpolateAlongPolyline(route.path, polylineMetrics, 0);
        return {
          ...prev,
          stage: 'preparing',
          isRunning: true,
          progress: 0,
          position: pose.position,
          headingDeg: pose.headingDeg,
          remainingKm: route.distanceKm,
          remainingMinutes: route.totalEtaMinutes,
          orderNumber: prev.orderNumber ?? 'FM-4821',
          placedAtIso: prev.placedAtIso ?? new Date().toISOString(),
        };
      }
      return {
        ...prev,
        stage: prev.stage === 'checkout' ? 'preparing' : prev.stage,
        orderNumber: prev.orderNumber ?? 'FM-4821',
        placedAtIso: prev.placedAtIso ?? new Date().toISOString(),
        isRunning: !prev.isRunning,
      };
    });
  }, [route, polylineMetrics, eligibility.eligible]);

  const handleResetSimulation = useCallback(() => {
    if (!route) {
      setCourier(createInitialCourierState());
      return;
    }
    const pose = interpolateAlongPolyline(route.path, polylineMetrics, 0);
    setCourier({
      stage: 'checkout',
      isRunning: false,
      progress: 0,
      position: pose.position,
      headingDeg: pose.headingDeg,
      remainingKm: route.distanceKm,
      remainingMinutes: route.totalEtaMinutes,
      orderNumber: null,
      placedAtIso: null,
    });
  }, [route, polylineMetrics]);

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="brand-block">
          <div className="brand-logo" aria-hidden="true">
            <Store size={19} />
          </div>
          <div>
            <h1 className="brand-title">Fulton Market Fresh</h1>
            <p className="brand-subtitle">
              Chicago Restaurant &amp; Grocery Delivery Checkout &amp; Live Tracker
            </p>
          </div>
        </div>

        <div className="header-badges">
          <span className="hub-badge">
            <span className="hub-dot" />
            Hub: {KITCHEN_HUB.address}
          </span>
          <span
            className={`status-pill ${
              eligibility.eligible ? 'status-pill-ok' : 'status-pill-warn'
            }`}
          >
            {courier.isRunning
              ? 'Live Courier Active'
              : eligibility.eligible
                ? 'Zone Eligible (≤ 8 km)'
                : 'Check Delivery Zone'}
          </span>
        </div>
      </header>

      <main className="split-workspace">
        <aside className="sidebar-pane" aria-label="Checkout and order controls">
          <CheckoutAddressForm
            addressInput={addressInput}
            onAddressInputChange={setAddressInput}
            onValidateAddress={(addr, el) => {
              void runValidationAndRouting(addr, el);
            }}
            isValidating={isValidating}
            validationError={validationError}
            verdict={verdict}
            eligibility={eligibility}
            route={route}
          />

          <DeliveryDispatchPanel
            route={route}
            tier={tier}
            eligibility={eligibility}
            courier={courier}
            isRouting={isRouting}
            routeError={routeError}
            onPlaceOrder={handlePlaceOrder}
            onToggleCourierSimulation={handleToggleCourierSimulation}
            onResetSimulation={handleResetSimulation}
          />

          <OrderReceiptCard
            apiKey={apiKey}
            items={INITIAL_BASKET_ITEMS}
            verdict={verdict}
            route={route}
            tier={tier}
            eligibility={eligibility}
            courier={courier}
          />
        </aside>

        <section className="map-pane" aria-label="Live delivery tracking map">
          <LiveTrackingMap
            verdict={verdict}
            route={route}
            tier={tier}
            eligibility={eligibility}
            courier={courier}
          />
        </section>
      </main>
    </div>
  );
}

function MissingKeyScreen() {
  return (
    <div className="missing-key-shell">
      <div className="missing-key-card">
        <div className="missing-key-icon">
          <KeyRound size={26} />
        </div>
        <h1>Google Maps API Key Required</h1>
        <p>
          Set <code>VITE_GOOGLE_MAPS_API_KEY</code> inside <code>.env.local</code>{' '}
          to launch the Fulton Market Fresh delivery checkout and live order tracker.
        </p>
        <div className="missing-key-steps">
          <div className="step-item">
            <strong>1.</strong> Copy <code>.env.example</code> to{' '}
            <code>.env.local</code>
          </div>
          <div className="step-item">
            <strong>2.</strong> Enable Maps JavaScript API, Places API (New),
            Address Validation API, Routes API, and Maps Static API (or start with a{' '}
            <a
              href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
              target="_blank"
              rel="noreferrer"
            >
              free Maps Demo Key
            </a>
            ).
          </div>
          <div className="step-item">
            <strong>3.</strong> Restart <code>npm run dev</code> or rebuild with{' '}
            <code>npm run build</code>.
          </div>
        </div>
        <div className="missing-key-note">
          <ShieldAlert size={15} />
          <span>API keys are never hardcoded in source control.</span>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim() ?? '';

  if (!apiKey || apiKey === 'your_google_maps_api_key_here') {
    return <MissingKeyScreen />;
  }

  return (
    <APIProvider apiKey={apiKey} language="en" region="US">
      <DeliveryWorkspace apiKey={apiKey} />
    </APIProvider>
  );
}
