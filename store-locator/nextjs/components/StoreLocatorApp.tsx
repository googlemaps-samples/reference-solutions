'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MapsLibraryLoader } from '@googlemaps/react';
import {
  Building2,
  Clock,
  Coffee,
  Landmark,
  MapPin,
  Navigation,
  Search,
  Sparkles,
  Star,
  Store,
  X,
  Zap,
} from 'lucide-react';
import {
  BRANCH_TYPE_META,
  DEFAULT_ORIGIN,
  NYC_ORIGIN_PRESETS,
  SEED_SEARCH_QUERIES,
  SERVICE_TAG_META,
  formatDistance,
  formatDuration,
  normalizePlaceToBranch,
  parseDurationSeconds,
} from '@/lib/branch-classifier';
import type {
  ActiveRoute,
  AutocompletePredictionItem,
  BranchLocation,
  BranchType,
  OriginLocation,
  RawPlaceResult,
  RouteMetrics,
  ServiceTag,
  TravelMode,
} from '@/lib/types';
import { MapsErrorBoundary } from './MapsErrorBoundary';
import {
  MAP_LIBRARIES,
  StoreLocatorMap,
  type ClientMapsSdkBridge,
} from './StoreLocatorMap';

const SERVICE_FILTERS: Array<{
  tag: ServiceTag;
  testId: string;
  label: string;
}> = [
  { tag: 'pickup', testId: 'filter-service-pickup', label: 'Click & Collect' },
  { tag: 'coffee', testId: 'filter-service-coffee', label: 'Express Espresso' },
  { tag: 'cash', testId: 'filter-service-cash', label: 'Cash Deposit' },
  { tag: 'open24', testId: 'filter-service-open24', label: 'Open 24h' },
];

export function StoreLocatorApp() {
  const [branches, setBranches] = useState<BranchLocation[]>([]);
  const [isLoadingBranches, setIsLoadingBranches] = useState<boolean>(true);
  const [placesError, setPlacesError] = useState<string | null>(null);

  const [origin, setOrigin] = useState<OriginLocation>(DEFAULT_ORIGIN);
  const [originInput, setOriginInput] = useState<string>(DEFAULT_ORIGIN.name);
  const [predictions, setPredictions] = useState<AutocompletePredictionItem[]>(
    [],
  );
  const [isDropdownOpen, setIsDropdownOpen] = useState<boolean>(false);
  const [isSearchingOrigin, setIsSearchingOrigin] = useState<boolean>(false);

  const [travelMode, setTravelMode] = useState<TravelMode>('DRIVE');
  const [selectedType, setSelectedType] = useState<BranchType | 'all'>('all');
  const [selectedServices, setSelectedServices] = useState<ServiceTag[]>([]);

  const [metricsByBranchId, setMetricsByBranchId] = useState<
    Record<string, RouteMetrics>
  >({});
  const [isLoadingMatrix, setIsLoadingMatrix] = useState<boolean>(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
  const [activeRoute, setActiveRoute] = useState<ActiveRoute | null>(null);
  const [isComputingRoute, setIsComputingRoute] = useState<boolean>(false);
  const [routeFitTrigger, setRouteFitTrigger] = useState<number>(0);

  const [sdkReady, setSdkReady] = useState<boolean>(false);
  const sdkBridgeRef = useRef<ClientMapsSdkBridge | null>(null);
  const autocompleteResolveRef = useRef<
    ((placeId: string) => Promise<OriginLocation | null>) | null
  >(null);
  const restSessionTokenRef = useRef<string | null>(null);
  const sdkSessionTokenRef =
    useRef<google.maps.places.AutocompleteSessionToken | null>(null);

  const searchWrapperRef = useRef<HTMLDivElement>(null);
  const placesFatalErrorRef = useRef<boolean>(false);
  const matrixFatalErrorRef = useRef<boolean>(false);

  const handleSdkReady = useCallback((bridge: ClientMapsSdkBridge) => {
    sdkBridgeRef.current = bridge;
    setSdkReady(true);
  }, []);

  // Close autocomplete dropdown when clicking outside
  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        searchWrapperRef.current &&
        !searchWrapperRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Load live NYC branches on mount via /api/places/search (with Maps JS SDK fallback if server key is referrer-restricted)
  useEffect(() => {
    if (placesFatalErrorRef.current) return;
    let cancelled = false;

    async function loadBranches() {
      setIsLoadingBranches(true);
      setPlacesError(null);

      try {
        const responses = await Promise.all(
          SEED_SEARCH_QUERIES.map(async ({ query, seedCategory }) => {
            const res = await fetch('/api/places/search', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                textQuery: query,
                maxResultCount: 12,
              }),
            });

            if (res.status === 403 || res.status === 503) {
              throw new Error(`BFF_FALLBACK_${res.status}`);
            }

            if (!res.ok) {
              const errData = await res.json().catch(() => ({}));
              if (res.status === 400 || res.status === 429) {
                placesFatalErrorRef.current = true;
              }
              throw new Error(
                errData.error ?? `Places Search failed (${res.status})`,
              );
            }

            const payload = (await res.json()) as {
              places?: RawPlaceResult[];
            };
            return (payload.places ?? []).map((p) => ({
              ...p,
              seedCategory,
            }));
          }),
        );

        if (cancelled) return;
        const deduped = new Map<string, BranchLocation>();
        for (const group of responses) {
          for (const raw of group) {
            const normalized = normalizePlaceToBranch(raw);
            if (normalized && !deduped.has(normalized.id)) {
              deduped.set(normalized.id, normalized);
            }
          }
        }
        setBranches(Array.from(deduped.values()));
      } catch (err) {
        if (cancelled) return;
        const message =
          err instanceof Error ? err.message : 'Unable to load NYC branches';

        if (message.startsWith('BFF_FALLBACK_') && sdkBridgeRef.current) {
          try {
            const sdkGroups = await Promise.all(
              SEED_SEARCH_QUERIES.map(async ({ query, seedCategory }) => {
                const rawList =
                  await sdkBridgeRef.current!.searchPlacesByText(query);
                return rawList.map((p) => ({ ...p, seedCategory }));
              }),
            );
            if (cancelled) return;
            const deduped = new Map<string, BranchLocation>();
            for (const group of sdkGroups) {
              for (const raw of group) {
                const normalized = normalizePlaceToBranch(raw);
                if (normalized && !deduped.has(normalized.id)) {
                  deduped.set(normalized.id, normalized);
                }
              }
            }
            setBranches(Array.from(deduped.values()));
            setPlacesError(null);
          } catch (sdkErr) {
            if (!cancelled) {
              placesFatalErrorRef.current = true;
              setPlacesError(
                sdkErr instanceof Error
                  ? sdkErr.message
                  : 'Places API (New) request failed.',
              );
            }
          }
        } else if (!message.startsWith('BFF_FALLBACK_')) {
          setPlacesError(message);
        }
      } finally {
        if (!cancelled) {
          setIsLoadingBranches(false);
        }
      }
    }

    void loadBranches();
    return () => {
      cancelled = true;
    };
  }, [sdkReady]);

  // Compute Route Matrix whenever origin, travelMode, or branches list changes
  const branchCount = branches.length;
  useEffect(() => {
    if (branchCount === 0 || matrixFatalErrorRef.current) return;
    let cancelled = false;

    async function computeMatrix() {
      setIsLoadingMatrix(true);
      setRouteError(null);

      try {
        const res = await fetch('/api/routes/matrix', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            origin: origin.location,
            destinations: branches.map((b) => ({
              id: b.id,
              lat: b.location.lat,
              lng: b.location.lng,
            })),
            travelMode,
          }),
        });

        if (res.status === 403 || res.status === 503) {
          throw new Error(`BFF_FALLBACK_${res.status}`);
        }

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          if (res.status === 400 || res.status === 429) {
            matrixFatalErrorRef.current = true;
          }
          throw new Error(
            errData.error ?? `Route Matrix failed (${res.status})`,
          );
        }

        const data = (await res.json()) as {
          elements?: Array<{
            destinationId?: string | null;
            destinationIndex?: number;
            condition?: string;
            distanceMeters?: number;
            duration?: string;
            localizedValues?: {
              distance?: { text?: string };
              duration?: { text?: string };
            };
          }>;
        };

        if (cancelled) return;
        const nextMetrics: Record<string, RouteMetrics> = {};
        for (const el of data.elements ?? []) {
          const id =
            el.destinationId ??
            (typeof el.destinationIndex === 'number'
              ? branches[el.destinationIndex]?.id
              : undefined);
          if (!id) continue;

          const ok = el.condition === 'ROUTE_EXISTS';
          const distanceMeters =
            typeof el.distanceMeters === 'number'
              ? el.distanceMeters
              : Number.POSITIVE_INFINITY;
          const durationSeconds = parseDurationSeconds(el.duration);

          nextMetrics[id] = {
            destinationId: id,
            distanceMeters,
            durationSeconds,
            distanceText:
              el.localizedValues?.distance?.text ??
              formatDistance(distanceMeters),
            durationText:
              el.localizedValues?.duration?.text ??
              formatDuration(durationSeconds),
            condition: ok ? 'ROUTE_EXISTS' : 'ROUTE_NOT_FOUND',
          };
        }
        setMetricsByBranchId(nextMetrics);
      } catch (err) {
        if (cancelled) return;
        const message =
          err instanceof Error ? err.message : 'Route Matrix error';

        if (message.startsWith('BFF_FALLBACK_') && sdkBridgeRef.current) {
          try {
            const fallbackMetrics =
              await sdkBridgeRef.current.computeMatrixFallback(
                origin.location,
                branches,
                travelMode,
              );
            if (!cancelled) {
              setMetricsByBranchId(fallbackMetrics);
              setRouteError(null);
            }
          } catch (sdkErr) {
            if (!cancelled) {
              matrixFatalErrorRef.current = true;
              setRouteError(
                sdkErr instanceof Error
                  ? sdkErr.message
                  : 'Routes Matrix computation failed.',
              );
            }
          }
        } else if (!message.startsWith('BFF_FALLBACK_')) {
          setRouteError(message);
        }
      } finally {
        if (!cancelled) {
          setIsLoadingMatrix(false);
        }
      }
    }

    void computeMatrix();
    return () => {
      cancelled = true;
    };
  }, [
    branchCount,
    branches,
    origin.location.lat,
    origin.location.lng,
    sdkReady,
    travelMode,
  ]);

  // Filter & rank branches by live road ETA
  const filteredBranches = useMemo(() => {
    const matching = branches.filter((branch) => {
      if (selectedType !== 'all' && branch.branchType !== selectedType) {
        return false;
      }
      for (const reqService of selectedServices) {
        if (!branch.services.includes(reqService)) {
          return false;
        }
      }
      return true;
    });

    return matching.sort((a, b) => {
      const mA = metricsByBranchId[a.id];
      const mB = metricsByBranchId[b.id];
      const durA =
        mA && mA.condition === 'ROUTE_EXISTS'
          ? mA.durationSeconds
          : Number.POSITIVE_INFINITY;
      const durB =
        mB && mB.condition === 'ROUTE_EXISTS'
          ? mB.durationSeconds
          : Number.POSITIVE_INFINITY;
      if (durA !== durB) return durA - durB;
      return a.name.localeCompare(b.name);
    });
  }, [branches, metricsByBranchId, selectedServices, selectedType]);

  const fastestBranch = useMemo(() => {
    if (filteredBranches.length === 0) return null;
    const withRoute = filteredBranches.find(
      (b) => metricsByBranchId[b.id]?.condition === 'ROUTE_EXISTS',
    );
    return withRoute ?? filteredBranches[0];
  }, [filteredBranches, metricsByBranchId]);

  const fastestBranchId = fastestBranch?.id ?? null;

  // Fetch active route polyline whenever selectedBranchId, origin, or travelMode changes
  const selectedBranch = useMemo(
    () => branches.find((b) => b.id === selectedBranchId) ?? null,
    [branches, selectedBranchId],
  );

  useEffect(() => {
    if (!selectedBranch) {
      setActiveRoute(null);
      return;
    }

    let cancelled = false;
    const targetBranch = selectedBranch;

    async function computeSelectedRoute() {
      setIsComputingRoute(true);
      setRouteError(null);

      try {
        const res = await fetch('/api/routes/compute', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            origin: origin.location,
            destination: targetBranch.location,
            travelMode,
          }),
        });

        if (res.status === 403 || res.status === 503) {
          throw new Error(`BFF_FALLBACK_${res.status}`);
        }

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(
            errData.error ?? `Compute Routes failed (${res.status})`,
          );
        }

        const data = (await res.json()) as {
          routes?: Array<{
            duration?: string;
            distanceMeters?: number;
            polyline?: { encodedPolyline?: string };
            localizedValues?: {
              distance?: { text?: string };
              duration?: { text?: string };
            };
          }>;
        };

        if (cancelled) return;
        const r = data.routes?.[0];
        if (!r) {
          setActiveRoute(null);
          return;
        }

        const distanceMeters = r.distanceMeters ?? 0;
        const durationSeconds = parseDurationSeconds(r.duration);

        setActiveRoute({
          branchId: targetBranch.id,
          travelMode,
          distanceMeters,
          durationSeconds,
          distanceText:
            r.localizedValues?.distance?.text ?? formatDistance(distanceMeters),
          durationText:
            r.localizedValues?.duration?.text ??
            formatDuration(durationSeconds),
          encodedPolyline: r.polyline?.encodedPolyline,
        });
      } catch (err) {
        if (cancelled) return;
        const message =
          err instanceof Error ? err.message : 'Route compute error';
        if (message.startsWith('BFF_FALLBACK_') && sdkBridgeRef.current) {
          try {
            const fallback = await sdkBridgeRef.current.computeRouteFallback(
              origin.location,
              targetBranch,
              travelMode,
            );
            if (!cancelled) {
              setActiveRoute(fallback);
              setRouteError(null);
            }
          } catch (sdkErr) {
            if (!cancelled) {
              setRouteError(
                sdkErr instanceof Error
                  ? sdkErr.message
                  : 'Unable to compute route.',
              );
            }
          }
        } else if (!message.startsWith('BFF_FALLBACK_')) {
          setRouteError(message);
        }
      } finally {
        if (!cancelled) {
          setIsComputingRoute(false);
        }
      }
    }

    void computeSelectedRoute();
    return () => {
      cancelled = true;
    };
  }, [
    origin.location.lat,
    origin.location.lng,
    sdkReady,
    selectedBranch,
    travelMode,
  ]);

  // Debounced Places API (New) Autocomplete for starting origin
  const handleOriginInputChange = useCallback((value: string) => {
    setOriginInput(value);
    if (value.trim().length < 2) {
      setPredictions([]);
      setIsDropdownOpen(false);
      return;
    }
    if (!restSessionTokenRef.current && typeof crypto !== 'undefined') {
      restSessionTokenRef.current = crypto.randomUUID();
    }
    if (!sdkSessionTokenRef.current && sdkBridgeRef.current) {
      sdkSessionTokenRef.current = sdkBridgeRef.current.createSessionToken();
    }
    setIsDropdownOpen(true);
  }, []);

  useEffect(() => {
    const trimmed = originInput.trim();
    if (!isDropdownOpen || trimmed.length < 2) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsSearchingOrigin(true);
      try {
        const res = await fetch('/api/places/autocomplete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            input: trimmed,
            sessionToken: restSessionTokenRef.current ?? undefined,
          }),
        });

        if (res.status === 403 || res.status === 503) {
          throw new Error(`BFF_FALLBACK_${res.status}`);
        }

        if (!res.ok) {
          throw new Error(`Autocomplete failed (${res.status})`);
        }

        const data = (await res.json()) as {
          suggestions?: Array<{
            placePrediction?: {
              placeId?: string;
              text?: { text?: string };
              structuredFormat?: {
                mainText?: { text?: string };
                secondaryText?: { text?: string };
              };
            };
          }>;
        };

        if (cancelled) return;
        autocompleteResolveRef.current = null;
        const mapped: AutocompletePredictionItem[] = [];
        for (const s of data.suggestions ?? []) {
          const p = s.placePrediction;
          if (!p?.placeId) continue;
          const fullText = p.text?.text ?? '';
          mapped.push({
            placeId: p.placeId,
            text: fullText,
            mainText: p.structuredFormat?.mainText?.text ?? fullText,
            secondaryText: p.structuredFormat?.secondaryText?.text ?? '',
          });
        }
        setPredictions(mapped);
      } catch (err) {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : '';
        if (message.startsWith('BFF_FALLBACK_') && sdkBridgeRef.current) {
          try {
            const result = await sdkBridgeRef.current.fetchAutocomplete(
              trimmed,
              sdkSessionTokenRef.current,
            );
            if (!cancelled) {
              autocompleteResolveRef.current = result.resolvePrediction;
              setPredictions(result.suggestions);
            }
          } catch {
            if (!cancelled) setPredictions([]);
          }
        }
      } finally {
        if (!cancelled) setIsSearchingOrigin(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isDropdownOpen, originInput]);

  const handleSelectPrediction = useCallback(
    async (prediction: AutocompletePredictionItem) => {
      setIsDropdownOpen(false);
      setPredictions([]);
      setOriginInput(prediction.mainText);

      try {
        if (autocompleteResolveRef.current) {
          const resolved = await autocompleteResolveRef.current(
            prediction.placeId,
          );
          if (resolved) {
            setOrigin(resolved);
            setOriginInput(resolved.name);
            sdkSessionTokenRef.current = null;
            restSessionTokenRef.current = null;
            setRouteFitTrigger((n) => n + 1);
            return;
          }
        }

        const tokenParam = restSessionTokenRef.current
          ? `&sessionToken=${encodeURIComponent(restSessionTokenRef.current)}`
          : '';
        const res = await fetch(
          `/api/places/details?placeId=${encodeURIComponent(prediction.placeId)}${tokenParam}`,
        );

        if (res.ok) {
          const detail = (await res.json()) as {
            id?: string;
            displayName?: { text?: string };
            formattedAddress?: string;
            location?: { latitude?: number; longitude?: number };
          };
          if (
            typeof detail.location?.latitude === 'number' &&
            typeof detail.location?.longitude === 'number'
          ) {
            const nextOrigin: OriginLocation = {
              placeId: detail.id ?? prediction.placeId,
              name: detail.displayName?.text ?? prediction.mainText,
              address: detail.formattedAddress ?? prediction.text,
              location: {
                lat: detail.location.latitude,
                lng: detail.location.longitude,
              },
            };
            setOrigin(nextOrigin);
            setOriginInput(nextOrigin.name);
            setRouteFitTrigger((n) => n + 1);
          }
        } else if (sdkBridgeRef.current) {
          const geocoded = await sdkBridgeRef.current.geocodeAddress(
            prediction.text,
          );
          if (geocoded) {
            setOrigin(geocoded);
            setOriginInput(geocoded.name);
            setRouteFitTrigger((n) => n + 1);
          }
        }
      } finally {
        restSessionTokenRef.current = null;
        sdkSessionTokenRef.current = null;
      }
    },
    [],
  );

  const handleOriginKeyDown = useCallback(
    async (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Escape') {
        setIsDropdownOpen(false);
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        if (predictions.length > 0) {
          await handleSelectPrediction(predictions[0]);
          return;
        }
        if (originInput.trim().length >= 2 && sdkBridgeRef.current) {
          const geocoded = await sdkBridgeRef.current.geocodeAddress(
            originInput.trim(),
          );
          if (geocoded) {
            setOrigin(geocoded);
            setOriginInput(geocoded.name);
            setIsDropdownOpen(false);
            setRouteFitTrigger((n) => n + 1);
          }
        }
      }
    },
    [handleSelectPrediction, originInput, predictions],
  );

  const handlePresetChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      const preset = NYC_ORIGIN_PRESETS.find((p) => p.name === e.target.value);
      if (preset) {
        setOrigin(preset);
        setOriginInput(preset.name);
        setIsDropdownOpen(false);
        setRouteFitTrigger((n) => n + 1);
      }
    },
    [],
  );

  const handleSelectBranch = useCallback((branchId: string) => {
    setSelectedBranchId(branchId);
    setRouteFitTrigger((n) => n + 1);
  }, []);

  const handleRouteToFastest = useCallback(() => {
    if (!fastestBranch) return;
    setSelectedBranchId(fastestBranch.id);
    setRouteFitTrigger((n) => n + 1);
  }, [fastestBranch]);

  const toggleServiceFilter = useCallback((tag: ServiceTag) => {
    setSelectedServices((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag],
    );
  }, []);

  const bannerBranch = selectedBranch ?? fastestBranch;
  const bannerMetrics = bannerBranch
    ? metricsByBranchId[bannerBranch.id]
    : undefined;

  return (
    <div className="app-shell">
      <header className="app-header" data-testid="app-header">
        <div className="brand-block">
          <div className="brand-logo" aria-hidden="true">
            <Store size={19} />
          </div>
          <div>
            <h1 className="brand-title">MetroGrid NYC</h1>
            <p className="brand-subtitle">
              Flagships, Express Kiosks &amp; 24/7 ATMs
            </p>
          </div>
        </div>

        <div className="header-controls">
          <div className="origin-search-wrapper" ref={searchWrapperRef}>
            <div className="origin-input-box">
              <Search size={15} className="origin-input-icon" />
              <input
                type="text"
                className="origin-search-input"
                data-testid="origin-search-input"
                aria-label="Search NYC starting location"
                placeholder="Search NYC starting address or station..."
                value={originInput}
                onChange={(e) => handleOriginInputChange(e.target.value)}
                onFocus={() => {
                  if (predictions.length > 0) setIsDropdownOpen(true);
                }}
                onKeyDown={handleOriginKeyDown}
              />
              {originInput && (
                <button
                  type="button"
                  className="origin-clear-btn"
                  aria-label="Clear origin search"
                  onClick={() => {
                    setOriginInput('');
                    setPredictions([]);
                    setIsDropdownOpen(false);
                  }}
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {isDropdownOpen && (
              <div
                className="autocomplete-dropdown"
                data-testid="autocomplete-dropdown"
                role="listbox"
              >
                <div className="autocomplete-section-label">
                  {isSearchingOrigin
                    ? 'Searching NYC places...'
                    : 'NYC Origin Suggestions'}
                </div>
                {predictions.length === 0 && !isSearchingOrigin ? (
                  <div className="autocomplete-item">
                    <span className="autocomplete-item-sub">
                      Type a Manhattan/NYC street, landmark, or subway station
                      and press Enter
                    </span>
                  </div>
                ) : (
                  predictions.map((item) => (
                    <button
                      key={item.placeId}
                      type="button"
                      className="autocomplete-item"
                      role="option"
                      aria-selected={false}
                      onClick={() => void handleSelectPrediction(item)}
                    >
                      <MapPin
                        size={14}
                        style={{ marginTop: 2, flexShrink: 0, color: '#1d4ed8' }}
                      />
                      <div>
                        <div className="autocomplete-item-main">
                          {item.mainText}
                        </div>
                        {item.secondaryText && (
                          <div className="autocomplete-item-sub">
                            {item.secondaryText}
                          </div>
                        )}
                      </div>
                    </button>
                  ))
                )}
                <div className="autocomplete-attribution" translate="no">
                  Powered by Google Maps
                </div>
              </div>
            )}
          </div>

          <select
            className="preset-select"
            aria-label="Quick NYC origin preset"
            value={
              NYC_ORIGIN_PRESETS.some((p) => p.name === origin.name)
                ? origin.name
                : ''
            }
            onChange={handlePresetChange}
          >
            <option value="" disabled>
              Quick NYC Origin...
            </option>
            {NYC_ORIGIN_PRESETS.map((preset) => (
              <option key={preset.name} value={preset.name}>
                {preset.name}
              </option>
            ))}
          </select>

          <select
            className="travel-mode-select"
            data-testid="travel-mode-select"
            aria-label="Travel mode"
            value={travelMode}
            onChange={(e) => setTravelMode(e.target.value as TravelMode)}
          >
            <option value="DRIVE">Drive</option>
            <option value="WALK">Walk</option>
            <option value="TRANSIT">Transit</option>
          </select>

          <button
            type="button"
            className="route-fastest-button"
            data-testid="route-fastest-button"
            disabled={!fastestBranch}
            onClick={handleRouteToFastest}
          >
            <Navigation size={14} />
            Route to Fastest
          </button>
        </div>
      </header>

      <div className="workspace">
        <aside className="sidebar">
          <div className="sidebar-filters">
            <div>
              <div className="filter-group-label">Branch Type</div>
              <div className="filter-chips-row">
                <button
                  type="button"
                  data-testid="filter-type-all"
                  className={`filter-chip ${selectedType === 'all' ? 'filter-chip--active' : ''}`}
                  onClick={() => setSelectedType('all')}
                >
                  All ({branches.length})
                </button>
                <button
                  type="button"
                  data-testid="filter-type-flagship"
                  className={`filter-chip filter-chip--flagship ${selectedType === 'flagship' ? 'filter-chip--active' : ''}`}
                  onClick={() => setSelectedType('flagship')}
                >
                  <Building2 size={12} />
                  Flagship Store
                </button>
                <button
                  type="button"
                  data-testid="filter-type-kiosk"
                  className={`filter-chip filter-chip--kiosk ${selectedType === 'kiosk' ? 'filter-chip--active' : ''}`}
                  onClick={() => setSelectedType('kiosk')}
                >
                  <Coffee size={12} />
                  Express Kiosk
                </button>
                <button
                  type="button"
                  data-testid="filter-type-atm"
                  className={`filter-chip filter-chip--atm ${selectedType === 'atm' ? 'filter-chip--active' : ''}`}
                  onClick={() => setSelectedType('atm')}
                >
                  <Landmark size={12} />
                  24/7 ATM
                </button>
              </div>
            </div>

            <div>
              <div className="filter-group-label">
                Inventory &amp; Service Availability
              </div>
              <div className="filter-chips-row">
                {SERVICE_FILTERS.map((svc) => {
                  const active = selectedServices.includes(svc.tag);
                  return (
                    <button
                      key={svc.tag}
                      type="button"
                      data-testid={svc.testId}
                      className={`service-toggle ${active ? 'service-toggle--active' : ''}`}
                      onClick={() => toggleServiceFilter(svc.tag)}
                    >
                      {svc.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="route-summary-banner" data-testid="route-summary-banner">
            <div className="route-summary-main">
              <span className="route-summary-kicker">
                {selectedBranch
                  ? `Active Route (${travelMode})`
                  : `Fastest Nearby (${travelMode})`}
              </span>
              <span className="route-summary-title">
                {bannerBranch
                  ? bannerBranch.name
                  : isLoadingBranches
                    ? 'Discovering live NYC branches...'
                    : 'No matching branches'}
              </span>
            </div>
            <div className="route-summary-stats">
              <span className="route-stat-pill">
                {isComputingRoute
                  ? 'Routing...'
                  : activeRoute && selectedBranch
                    ? `${activeRoute.durationText} • ${activeRoute.distanceText}`
                    : bannerMetrics?.condition === 'ROUTE_EXISTS'
                      ? `${bannerMetrics.durationText} • ${bannerMetrics.distanceText}`
                      : isLoadingMatrix
                        ? 'Calculating...'
                        : 'Select branch'}
              </span>
            </div>
          </div>

          <div className="status-bar">
            <span>
              Origin: <strong>{origin.name}</strong>
            </span>
            <span>
              {filteredBranches.length} branch
              {filteredBranches.length === 1 ? '' : 'es'}
            </span>
          </div>

          {(placesError || routeError) && (
            <div className="error-banner" role="alert">
              {placesError ?? routeError}
            </div>
          )}

          <div className="branch-list" data-testid="branch-list">
            {isLoadingBranches && branches.length === 0 ? (
              <div className="empty-state">
                Loading live NYC flagship stores, kiosks, and 24/7 ATMs via
                Places API (New)...
              </div>
            ) : filteredBranches.length === 0 ? (
              <div className="empty-state">
                No branches match your active type and inventory filters. Try
                clearing a service toggle.
              </div>
            ) : (
              filteredBranches.map((branch) => {
                const isSelected = branch.id === selectedBranchId;
                const isFastest = branch.id === fastestBranchId;
                const metrics = metricsByBranchId[branch.id];
                const meta = BRANCH_TYPE_META[branch.branchType];

                return (
                  <button
                    key={branch.id}
                    type="button"
                    data-testid="branch-card"
                    className={`branch-card ${isSelected ? 'branch-card--selected' : ''}`}
                    onClick={() => handleSelectBranch(branch.id)}
                  >
                    <div className="branch-card-top">
                      <div className="branch-badges">
                        <span
                          className="branch-type-badge"
                          style={{
                            color: meta.color,
                            backgroundColor: meta.bgSoft,
                            border: `1px solid ${meta.borderColor}`,
                          }}
                        >
                          {meta.label}
                        </span>
                        {isFastest && (
                          <span
                            className="fastest-branch-badge"
                            data-testid="fastest-branch-badge"
                          >
                            <Zap size={11} />
                            Fastest Nearby
                          </span>
                        )}
                      </div>

                      <div className="branch-metrics">
                        <span className="branch-eta" data-testid="branch-eta">
                          {metrics?.condition === 'ROUTE_EXISTS'
                            ? metrics.durationText
                            : isLoadingMatrix
                              ? '...'
                              : '—'}
                        </span>
                        <span
                          className="branch-distance"
                          data-testid="branch-distance"
                        >
                          {metrics?.condition === 'ROUTE_EXISTS'
                            ? metrics.distanceText
                            : '—'}
                        </span>
                      </div>
                    </div>

                    <h2 className="branch-name">{branch.name}</h2>
                    <p className="branch-address">{branch.address}</p>

                    {(branch.rating !== undefined || branch.todayHoursText) && (
                      <div className="branch-meta-row">
                        {branch.rating !== undefined && (
                          <span className="branch-rating">
                            <Star size={12} fill="#f59e0b" color="#f59e0b" />
                            {branch.rating.toFixed(1)}
                            {branch.userRatingCount !== undefined &&
                              ` (${branch.userRatingCount.toLocaleString()})`}
                          </span>
                        )}
                        {branch.todayHoursText && (
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                            }}
                          >
                            <Clock size={12} />
                            {branch.todayHoursText}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="branch-services-row">
                      {branch.services.map((tag) => (
                        <span key={tag} className="branch-service-tag">
                          {SERVICE_TAG_META[tag].label}
                        </span>
                      ))}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        <main className="map-pane">
          <div className="map-container" data-testid="map-container">
            <MapsErrorBoundary>
              <MapsLibraryLoader
                libraries={MAP_LIBRARIES}
                fallback={
                  <div className="map-skeleton">
                    <Sparkles size={24} />
                    <span>Loading interactive NYC Google Map...</span>
                  </div>
                }
              >
                <StoreLocatorMap
                  branches={filteredBranches}
                  origin={origin}
                  selectedBranchId={selectedBranchId}
                  fastestBranchId={fastestBranchId}
                  metricsByBranchId={metricsByBranchId}
                  activeRoute={activeRoute}
                  routeFitTrigger={routeFitTrigger}
                  onSelectBranch={handleSelectBranch}
                  onSdkReady={handleSdkReady}
                />
              </MapsLibraryLoader>
            </MapsErrorBoundary>

            <div className="map-legend" data-testid="map-legend">
              <div className="map-legend-title">NYC Branch Network</div>
              <div className="map-legend-items">
                <div className="map-legend-row">
                  <span
                    className="legend-dot"
                    style={{ background: BRANCH_TYPE_META.flagship.color }}
                  />
                  <span>Flagship Store</span>
                </div>
                <div className="map-legend-row">
                  <span
                    className="legend-dot"
                    style={{ background: BRANCH_TYPE_META.kiosk.color }}
                  />
                  <span>Express Kiosk</span>
                </div>
                <div className="map-legend-row">
                  <span
                    className="legend-dot"
                    style={{ background: BRANCH_TYPE_META.atm.color }}
                  />
                  <span>24/7 ATM</span>
                </div>
                <div className="map-legend-row">
                  <span
                    className="legend-dot"
                    style={{ background: '#0f172a' }}
                  />
                  <span>Starting Origin</span>
                </div>
              </div>
              <div className="legend-hint">
                Zoom in or click a cluster badge to expand individual branch
                markers.
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
