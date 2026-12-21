import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  MapsLibraryLoader,
  MapsSetup,
  useMapsLibraries,
} from '@googlemaps/react';
import { CheckoutAddressCard } from './components/CheckoutAddressCard';
import { DeliveryDispatchCard } from './components/DeliveryDispatchCard';
import { LiveTrackingMap } from './components/LiveTrackingMap';
import { MapsErrorBoundary } from './components/MapsErrorBoundary';
import { OrderReceiptCard } from './components/OrderReceiptCard';
import {
  INITIAL_CENTER,
  KITCHEN_HUB,
  MAPS_LIBRARIES,
  SEED_ADDRESS,
} from './config/delivery';
import {
  buildStaticReceiptMapUrl,
  evaluateDeliveryZoneAndRoute,
  validateCheckoutAddress,
} from './services/deliveryService';
import type {
  AddressValidationSummary,
  CourierProgress,
  RouteEvaluation,
  ValidationStatus,
} from './types/delivery';
import {
  buildInterpolatedPath,
  samplePointAlongPath,
} from './utils/courierAnimation';
import './App.css';

const RAW_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();
const HAS_VALID_KEY =
  RAW_API_KEY.length > 0 && RAW_API_KEY !== 'your_google_maps_api_key_here';

const MAPS_OPTIONS = {
  key: RAW_API_KEY,
  v: 'weekly' as const,
  language: 'en',
  region: 'US',
  solutionChannel: 'gmp_git_agentsamples_v1.0.0',
};

const INITIAL_COURIER_PROGRESS: CourierProgress = {
  status: 'standby',
  fraction: 0,
  remainingMeters: 0,
  remainingMinutes: 0,
  currentStepIndex: 0,
  currentInstruction: 'Preparing order at Fulton Market Kitchen Hub',
  headingDegrees: 90,
};

const SIMULATION_DURATION_MS = 28000;

function DeliveryWorkspace({ apiKey }: { apiKey: string }) {
  const [addressValidationLib, routesLib, geometryLib] = useMapsLibraries([
    'addressValidation',
    'routes',
    'geometry',
  ]);

  const [addressQuery, setAddressQuery] = useState<string>(SEED_ADDRESS);
  const [validationStatus, setValidationStatus] =
    useState<ValidationStatus>('idle');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [validationSummary, setValidationSummary] =
    useState<AddressValidationSummary | null>(null);
  const [routeEvaluation, setRouteEvaluation] =
    useState<RouteEvaluation | null>(null);
  const [orderId, setOrderId] = useState<string>('ORD-4821');
  const [orderPlacedAt, setOrderPlacedAt] = useState<string | null>(null);
  const [courierProgress, setCourierProgress] = useState<CourierProgress>(
    INITIAL_COURIER_PROGRESS,
  );

  const courierMarkerRef =
    useRef<google.maps.marker.AdvancedMarkerElement | null>(null);
  const seededRef = useRef<boolean>(false);
  const requestSeqRef = useRef<number>(0);

  // Animation state refs so requestAnimationFrame runs at 60fps without re-renders
  const animFrameRef = useRef<number | null>(null);
  const animStatusRef = useRef<CourierProgress['status']>('standby');
  const animFractionRef = useRef<number>(0);
  const lastFrameTimeRef = useRef<number>(0);
  const lastUiSyncTimeRef = useRef<number>(0);

  const interpolatedPath = useMemo(() => {
    if (!routeEvaluation?.isEligible) {
      return buildInterpolatedPath([]);
    }
    return buildInterpolatedPath(routeEvaluation.path);
  }, [routeEvaluation]);

  const stopAnimationLoop = useCallback(() => {
    if (animFrameRef.current !== null) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
  }, []);

  const syncCourierProgressUi = useCallback(
    (
      status: CourierProgress['status'],
      fraction: number,
      headingDegrees: number,
      evalData: RouteEvaluation | null,
    ) => {
      if (!evalData) {
        setCourierProgress(INITIAL_COURIER_PROGRESS);
        return;
      }

      const remainingMeters = Math.max(
        0,
        Math.round(evalData.distanceMeters * (1 - fraction)),
      );
      const remainingMinutes =
        fraction >= 1
          ? 0
          : Math.max(1, Math.ceil(evalData.etaMinutes * (1 - fraction)));
      const stepCount = evalData.steps.length;
      const currentStepIndex =
        stepCount > 0
          ? Math.min(stepCount - 1, Math.floor(fraction * stepCount))
          : 0;
      const currentInstruction =
        fraction >= 1
          ? 'Arrived at customer drop-off'
          : evalData.steps[currentStepIndex]?.instruction ??
            'En route along delivery corridor';

      setCourierProgress({
        status,
        fraction,
        remainingMeters,
        remainingMinutes,
        currentStepIndex,
        currentInstruction,
        headingDegrees,
      });
    },
    [],
  );

  const startAnimationFrom = useCallback(
    (startFraction: number, evalData: RouteEvaluation) => {
      stopAnimationLoop();
      const pathData = buildInterpolatedPath(evalData.path);
      if (pathData.segments.length === 0) return;

      animStatusRef.current = 'en_route';
      animFractionRef.current = startFraction;
      lastFrameTimeRef.current = performance.now();
      lastUiSyncTimeRef.current = 0;

      const tick = (now: number) => {
        if (animStatusRef.current !== 'en_route') return;
        const deltaMs = Math.max(0, now - lastFrameTimeRef.current);
        lastFrameTimeRef.current = now;

        const nextFraction = Math.min(
          1,
          animFractionRef.current + deltaMs / SIMULATION_DURATION_MS,
        );
        animFractionRef.current = nextFraction;

        const { position, headingDegrees } = samplePointAlongPath(
          pathData,
          nextFraction,
          KITCHEN_HUB.location,
        );

        if (courierMarkerRef.current) {
          courierMarkerRef.current.position = position;
        }

        if (nextFraction >= 1) {
          animStatusRef.current = 'delivered';
          syncCourierProgressUi('delivered', 1, headingDegrees, evalData);
          animFrameRef.current = null;
          return;
        }

        if (now - lastUiSyncTimeRef.current >= 160) {
          lastUiSyncTimeRef.current = now;
          syncCourierProgressUi(
            'en_route',
            nextFraction,
            headingDegrees,
            evalData,
          );
        }

        animFrameRef.current = requestAnimationFrame(tick);
      };

      const initialSample = samplePointAlongPath(
        pathData,
        startFraction,
        KITCHEN_HUB.location,
      );
      if (courierMarkerRef.current) {
        courierMarkerRef.current.position = initialSample.position;
      }
      syncCourierProgressUi(
        'en_route',
        startFraction,
        initialSample.headingDegrees,
        evalData,
      );
      animFrameRef.current = requestAnimationFrame(tick);
    },
    [stopAnimationLoop, syncCourierProgressUi],
  );

  useEffect(() => {
    return () => {
      stopAnimationLoop();
    };
  }, [stopAnimationLoop]);

  const runCheckoutVerification = useCallback(
    async (
      query: string,
      fallbackPlace?: {
        formattedAddress?: string | null;
        placeId?: string | null;
        location?: google.maps.LatLngLiteral | null;
      },
    ) => {
      const seq = ++requestSeqRef.current;
      setAddressQuery(query);
      setValidationStatus('loading');
      setValidationError(null);
      stopAnimationLoop();

      try {
        const summary = await validateCheckoutAddress(
          addressValidationLib.AddressValidation,
          query,
          fallbackPlace,
        );
        if (seq !== requestSeqRef.current) return;

        setValidationSummary(summary);
        if (summary.formattedAddress) {
          setAddressQuery(summary.formattedAddress);
        }

        if (!summary.location) {
          setRouteEvaluation(null);
          setCourierProgress(INITIAL_COURIER_PROGRESS);
          setValidationStatus('error');
          setValidationError(
            'Could not resolve coordinates for this address. Try selecting a Chicago suggestion from Places Autocomplete.',
          );
          return;
        }

        const routeEval = await evaluateDeliveryZoneAndRoute(
          routesLib.Route,
          geometryLib,
          KITCHEN_HUB.location,
          summary.location,
        );
        if (seq !== requestSeqRef.current) return;

        setRouteEvaluation(routeEval);
        setValidationStatus('success');

        if (routeEval.isEligible && summary.isDeliverableGranularity) {
          startAnimationFrom(0, routeEval);
        } else {
          animStatusRef.current = 'standby';
          animFractionRef.current = 0;
          syncCourierProgressUi('standby', 0, 90, routeEval);
        }
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        const msg =
          err instanceof Error
            ? err.message
            : 'Checkout address & route validation failed.';
        setValidationStatus('error');
        setValidationError(msg);
        setRouteEvaluation(null);
        setCourierProgress(INITIAL_COURIER_PROGRESS);
      }
    },
    [
      addressValidationLib.AddressValidation,
      geometryLib,
      routesLib.Route,
      startAnimationFrom,
      stopAnimationLoop,
      syncCourierProgressUi,
    ],
  );

  // Seed initial Chicago address exactly once on mount
  useEffect(() => {
    if (seededRef.current) return;
    seededRef.current = true;
    void runCheckoutVerification(SEED_ADDRESS);
  }, [runCheckoutVerification]);

  const handlePlaceSelect = useCallback(
    (
      formattedAddress: string,
      placeId: string | null,
      location: google.maps.LatLngLiteral | null,
    ) => {
      void runCheckoutVerification(formattedAddress, {
        formattedAddress,
        placeId,
        location,
      });
    },
    [runCheckoutVerification],
  );

  const handleManualValidate = useCallback(
    (addressText: string) => {
      void runCheckoutVerification(addressText);
    },
    [runCheckoutVerification],
  );

  const handlePlaceOrder = useCallback(() => {
    if (!routeEvaluation?.isEligible) return;
    const nextOrderNum = 4822 + Math.floor(Math.random() * 900);
    setOrderId(`ORD-${nextOrderNum}`);
    setOrderPlacedAt(
      new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    );
    startAnimationFrom(0, routeEvaluation);
  }, [routeEvaluation, startAnimationFrom]);

  const handleToggleSimulation = useCallback(() => {
    if (!routeEvaluation?.isEligible) return;

    if (animStatusRef.current === 'en_route') {
      stopAnimationLoop();
      animStatusRef.current = 'paused';
      const sample = samplePointAlongPath(
        interpolatedPath,
        animFractionRef.current,
        KITCHEN_HUB.location,
      );
      syncCourierProgressUi(
        'paused',
        animFractionRef.current,
        sample.headingDegrees,
        routeEvaluation,
      );
      return;
    }

    if (animStatusRef.current === 'paused') {
      startAnimationFrom(animFractionRef.current, routeEvaluation);
      return;
    }

    startAnimationFrom(0, routeEvaluation);
  }, [
    interpolatedPath,
    routeEvaluation,
    startAnimationFrom,
    stopAnimationLoop,
    syncCourierProgressUi,
  ]);

  const staticMapUrl = useMemo(() => {
    if (!validationSummary?.location || !routeEvaluation) return '';
    return buildStaticReceiptMapUrl(
      apiKey,
      KITCHEN_HUB.location,
      validationSummary.location,
      routeEvaluation.encodedPolyline,
    );
  }, [apiKey, routeEvaluation, validationSummary?.location]);

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="top-bar__brand">
          <div className="brand-mark" aria-hidden="true">
            FM
          </div>
          <div>
            <h1 className="brand-title">Fulton Market Fresh</h1>
            <p className="brand-subtitle">
              Chicago On-Demand Delivery Checkout &amp; Live Tracker
            </p>
          </div>
        </div>

        <div className="top-bar__meta">
          <span className="hub-badge">
            🍳 {KITCHEN_HUB.name} ({KITCHEN_HUB.location.lat.toFixed(4)},{' '}
            {KITCHEN_HUB.location.lng.toFixed(4)})
          </span>
          <span
            className={`status-pill ${
              routeEvaluation?.isEligible
                ? 'status-pill--ok'
                : routeEvaluation
                  ? 'status-pill--warn'
                  : 'status-pill--idle'
            }`}
          >
            {routeEvaluation
              ? routeEvaluation.isEligible
                ? `Active Zone · ${routeEvaluation.distanceKm.toFixed(2)} km`
                : 'Outside 8 km / Zone'
              : 'Verifying Address'}
          </span>
        </div>
      </header>

      <main className="workspace">
        <aside className="sidebar" aria-label="Checkout and Order Receipt">
          <CheckoutAddressCard
            addressQuery={addressQuery}
            validationStatus={validationStatus}
            validationError={validationError}
            validationSummary={validationSummary}
            routeEvaluation={routeEvaluation}
            onAddressSelect={handlePlaceSelect}
            onValidateAddress={handleManualValidate}
          />

          <DeliveryDispatchCard
            validationSummary={validationSummary}
            routeEvaluation={routeEvaluation}
            courierProgress={courierProgress}
            orderPlacedAt={orderPlacedAt}
            orderId={orderId}
            onPlaceOrder={handlePlaceOrder}
            onToggleSimulation={handleToggleSimulation}
          />

          <OrderReceiptCard
            orderId={orderId}
            orderPlacedAt={orderPlacedAt}
            validationSummary={validationSummary}
            routeEvaluation={routeEvaluation}
            staticMapUrl={staticMapUrl}
          />
        </aside>

        <section className="map-pane" aria-label="Live Delivery Tracking Map">
          <LiveTrackingMap
            validationSummary={validationSummary}
            routeEvaluation={routeEvaluation}
            courierProgress={courierProgress}
            initialCourierPosition={INITIAL_CENTER}
            courierMarkerRef={courierMarkerRef}
          />
        </section>
      </main>
    </div>
  );
}

function MissingApiKeyView() {
  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="top-bar__brand">
          <div className="brand-mark" aria-hidden="true">
            FM
          </div>
          <div>
            <h1 className="brand-title">Fulton Market Fresh</h1>
            <p className="brand-subtitle">
              Chicago On-Demand Delivery Checkout &amp; Live Tracker
            </p>
          </div>
        </div>
      </header>
      <main className="missing-key-view">
        <div className="missing-key-card">
          <span className="card__eyebrow">Configuration Required</span>
          <h2>Set VITE_GOOGLE_MAPS_API_KEY in .env.local</h2>
          <p>
            Copy <code>.env.example</code> to <code>.env.local</code> and add a
            Google Maps Platform API key with <strong>Maps JavaScript API</strong>,{' '}
            <strong>Places API (New)</strong>,{' '}
            <strong>Address Validation API</strong>, <strong>Routes API</strong>,
            and <strong>Maps Static API</strong> enabled.
          </p>
          <p>
            Need a free prototyping key with no billing required? Visit{' '}
            <a
              href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
              target="_blank"
              rel="noreferrer"
            >
              Google Maps Demo Key
            </a>
            .
          </p>
        </div>
      </main>
    </div>
  );
}

export function App() {
  return (
    <>
      <MapsSetup options={MAPS_OPTIONS} />
      {HAS_VALID_KEY ? (
        <MapsErrorBoundary>
          <MapsLibraryLoader
            libraries={MAPS_LIBRARIES}
            fallback={
              <div className="loading-shell">
                <div className="loading-spinner" />
                <p>Loading Google Maps Platform libraries...</p>
              </div>
            }
          >
            <DeliveryWorkspace apiKey={RAW_API_KEY} />
          </MapsLibraryLoader>
        </MapsErrorBoundary>
      ) : (
        <MissingApiKeyView />
      )}
    </>
  );
}

export default App;
