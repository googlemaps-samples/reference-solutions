import { useMapsLibrary } from '@googlemaps/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { fetchLiveNycBranches } from '../services/placesService';
import {
  computeBranchRouteMatrix,
  computeSelectedBranchRoute,
} from '../services/routesService';
import type {
  ActiveRouteInfo,
  BranchLocation,
  BranchType,
  OriginLocation,
  RouteMetrics,
  ServiceTag,
  TravelModeOption,
} from '../types/locator';
import { BRANCH_TYPE_META, DEFAULT_ORIGIN } from '../types/locator';
import { AppHeader } from './AppHeader';
import { BranchSidebar } from './BranchSidebar';
import { StoreMap } from './StoreMap';

export function StoreLocatorWorkspace() {
  const { Place } = useMapsLibrary('places');
  const { RouteMatrix, Route } = useMapsLibrary('routes');
  const { spherical } = useMapsLibrary('geometry');
  const { UnitSystem } = useMapsLibrary('core');

  const [origin, setOrigin] = useState<OriginLocation>(DEFAULT_ORIGIN);
  const [travelMode, setTravelMode] = useState<TravelModeOption>('DRIVE');
  const [selectedType, setSelectedType] = useState<BranchType | 'all'>('all');
  const [selectedServices, setSelectedServices] = useState<ServiceTag[]>([]);

  const [allBranches, setAllBranches] = useState<BranchLocation[]>([]);
  const [isLoadingPlaces, setIsLoadingPlaces] = useState<boolean>(true);
  const [placesError, setPlacesError] = useState<string | null>(null);

  const [metricsById, setMetricsById] = useState<Record<string, RouteMetrics>>(
    {},
  );
  const [isComputingMatrix, setIsComputingMatrix] = useState<boolean>(false);
  const [matrixNotice, setMatrixNotice] = useState<string | null>(null);

  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
  const [activeRoute, setActiveRoute] = useState<ActiveRouteInfo | null>(null);
  const [isRouting, setIsRouting] = useState<boolean>(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  // StrictMode-safe in-flight promise ref for initial live Places Text Search
  const placesPromiseRef = useRef<Promise<BranchLocation[]> | null>(null);
  const matrixSeqRef = useRef<number>(0);
  const routeSeqRef = useRef<number>(0);
  const originRef = useRef<OriginLocation>(origin);
  originRef.current = origin;

  useEffect(() => {
    let active = true;

    if (!placesPromiseRef.current) {
      placesPromiseRef.current = fetchLiveNycBranches(Place);
    }

    setIsLoadingPlaces(true);
    placesPromiseRef.current
      .then((branches) => {
        if (!active) return;
        setAllBranches(branches);
        setPlacesError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const msg =
          err instanceof Error
            ? err.message
            : 'Failed to load live NYC branch locations.';
        setPlacesError(msg);
      })
      .finally(() => {
        if (active) {
          setIsLoadingPlaces(false);
        }
      });

    return () => {
      active = false;
    };
  }, [Place]);

  // Primitive origin key for stable effect dependencies
  const originKey = `${origin.location.lat.toFixed(6)},${origin.location.lng.toFixed(6)}`;

  useEffect(() => {
    if (allBranches.length === 0) return;

    let cancelled = false;
    const seq = ++matrixSeqRef.current;
    setIsComputingMatrix(true);

    computeBranchRouteMatrix({
      RouteMatrixClass: RouteMatrix,
      RouteClass: Route,
      spherical,
      UnitSystemEnum: UnitSystem,
      origin: originRef.current.location,
      branches: allBranches,
      travelMode,
    })
      .then(({ metricsById: nextMetrics, usedFallbackNotice }) => {
        if (cancelled || seq !== matrixSeqRef.current) return;
        setMetricsById(nextMetrics);
        setMatrixNotice(usedFallbackNotice);
      })
      .catch((err: unknown) => {
        if (cancelled || seq !== matrixSeqRef.current) return;
        console.warn('Route matrix computation error:', err);
      })
      .finally(() => {
        if (!cancelled && seq === matrixSeqRef.current) {
          setIsComputingMatrix(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    Route,
    RouteMatrix,
    UnitSystem,
    allBranches,
    originKey,
    spherical,
    travelMode,
  ]);

  const filteredBranches = useMemo(() => {
    const matching = allBranches.filter((branch) => {
      if (selectedType !== 'all' && branch.branchType !== selectedType) {
        return false;
      }
      if (selectedServices.length > 0) {
        for (const tag of selectedServices) {
          if (!branch.services.includes(tag)) {
            return false;
          }
        }
      }
      return true;
    });

    return [...matching].sort((a, b) => {
      const ma = metricsById[a.id];
      const mb = metricsById[b.id];
      if (ma && mb) {
        if (ma.durationMillis !== mb.durationMillis) {
          return ma.durationMillis - mb.durationMillis;
        }
        return ma.distanceMeters - mb.distanceMeters;
      }
      if (ma) return -1;
      if (mb) return 1;
      return 0;
    });
  }, [allBranches, metricsById, selectedServices, selectedType]);

  const fastestBranchId = useMemo(() => {
    let bestId: string | null = null;
    let bestDuration = Number.POSITIVE_INFINITY;
    let bestDistance = Number.POSITIVE_INFINITY;

    for (const branch of filteredBranches) {
      const m = metricsById[branch.id];
      if (!m) continue;
      if (
        m.durationMillis < bestDuration ||
        (m.durationMillis === bestDuration && m.distanceMeters < bestDistance)
      ) {
        bestId = branch.id;
        bestDuration = m.durationMillis;
        bestDistance = m.distanceMeters;
      }
    }
    return bestId ?? filteredBranches[0]?.id ?? null;
  }, [filteredBranches, metricsById]);

  const computeAndDrawRoute = useCallback(
    async (
      branch: BranchLocation,
      currentOrigin: OriginLocation,
      mode: TravelModeOption,
    ) => {
      const seq = ++routeSeqRef.current;
      setIsRouting(true);
      setRouteError(null);

      try {
        const result = await computeSelectedBranchRoute({
          RouteClass: Route,
          UnitSystemEnum: UnitSystem,
          origin: currentOrigin.location,
          branch,
          travelMode: mode,
        });

        if (seq !== routeSeqRef.current) return;

        const color = BRANCH_TYPE_META[branch.branchType].color;
        const polylines = result.route.createPolylines({
          polylineOptions: {
            strokeColor: color,
            strokeWeight: 5,
            strokeOpacity: 0.9,
          },
        });

        setActiveRoute({
          branchId: branch.id,
          branchName: branch.name,
          branchType: branch.branchType,
          travelMode: mode,
          distanceText: result.distanceText,
          durationText: result.durationText,
          distanceMeters: result.distanceMeters,
          durationMillis: result.durationMillis,
          path: result.path,
          polylines,
        });
      } catch (err: unknown) {
        if (seq !== routeSeqRef.current) return;
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to compute route to selected branch.';
        setRouteError(msg);
        setActiveRoute(null);
      } finally {
        if (seq === routeSeqRef.current) {
          setIsRouting(false);
        }
      }
    },
    [Route, UnitSystem],
  );

  // Recompute active route when origin or travelMode changes while a branch is selected
  useEffect(() => {
    if (!selectedBranchId) return;
    const branch = filteredBranches.find((b) => b.id === selectedBranchId);
    if (!branch) {
      setSelectedBranchId(null);
      setActiveRoute(null);
      return;
    }
    void computeAndDrawRoute(branch, originRef.current, travelMode);
  }, [computeAndDrawRoute, filteredBranches, originKey, selectedBranchId, travelMode]);

  const handleSelectBranch = useCallback(
    (branchId: string) => {
      setSelectedBranchId(branchId);
      const branch = filteredBranches.find((b) => b.id === branchId);
      if (branch) {
        void computeAndDrawRoute(branch, originRef.current, travelMode);
      }
    },
    [computeAndDrawRoute, filteredBranches, travelMode],
  );

  const handleRouteToFastest = useCallback(() => {
    if (!fastestBranchId) return;
    handleSelectBranch(fastestBranchId);
  }, [fastestBranchId, handleSelectBranch]);

  const handleToggleService = useCallback((service: ServiceTag) => {
    setSelectedServices((prev) =>
      prev.includes(service)
        ? prev.filter((item) => item !== service)
        : [...prev, service],
    );
  }, []);

  const handleClearFilters = useCallback(() => {
    setSelectedType('all');
    setSelectedServices([]);
  }, []);

  return (
    <div className="app-shell">
      <AppHeader
        origin={origin}
        onOriginChange={setOrigin}
        travelMode={travelMode}
        onTravelModeChange={setTravelMode}
        onRouteToFastest={handleRouteToFastest}
        hasFastestBranch={fastestBranchId !== null}
        isRouting={isRouting}
      />

      <div className="split-workspace">
        <BranchSidebar
          origin={origin}
          travelMode={travelMode}
          branches={filteredBranches}
          totalBranchCount={allBranches.length}
          isLoadingPlaces={isLoadingPlaces}
          placesError={placesError}
          isComputingMatrix={isComputingMatrix}
          matrixNotice={matrixNotice}
          metricsById={metricsById}
          fastestBranchId={fastestBranchId}
          selectedBranchId={selectedBranchId}
          activeRoute={activeRoute}
          routeError={routeError}
          selectedType={selectedType}
          onSelectType={setSelectedType}
          selectedServices={selectedServices}
          onToggleService={handleToggleService}
          onClearFilters={handleClearFilters}
          onSelectBranch={handleSelectBranch}
        />

        <StoreMap
          origin={origin}
          branches={filteredBranches}
          metricsById={metricsById}
          selectedBranchId={selectedBranchId}
          fastestBranchId={fastestBranchId}
          activeRoute={activeRoute}
          onSelectBranch={handleSelectBranch}
        />
      </div>
    </div>
  );
}
