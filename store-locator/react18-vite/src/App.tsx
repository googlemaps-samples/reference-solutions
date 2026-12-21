import React, { useCallback, useMemo, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { KeyRound, ExternalLink } from 'lucide-react';
import { HeaderBar } from './components/HeaderBar';
import { LocatorMap } from './components/LocatorMap';
import { Sidebar } from './components/Sidebar';
import { useBranchDiscovery } from './hooks/useBranchDiscovery';
import { useOriginAutocomplete } from './hooks/useOriginAutocomplete';
import { useRouteMatrix } from './hooks/useRouteMatrix';
import type {
  ActiveRouteInfo,
  BranchType,
  OriginPoint,
  ServiceTag,
  TravelModeKey
} from './types/locator';
import { DEFAULT_ORIGIN } from './utils/branchClassifier';

const StoreLocatorWorkspace: React.FC = () => {
  const [origin, setOrigin] = useState<OriginPoint>(DEFAULT_ORIGIN);
  const [travelMode, setTravelMode] = useState<TravelModeKey>('DRIVE');
  const [typeFilter, setTypeFilter] = useState<BranchType | 'all'>('all');
  const [selectedServices, setSelectedServices] = useState<ServiceTag[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);

  const [activeRoute, setActiveRoute] = useState<ActiveRouteInfo | null>(null);
  const [isRouting, setIsRouting] = useState<boolean>(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  const {
    branches,
    isLoading: isLoadingBranches,
    error: branchError,
    retry: retryDiscovery
  } = useBranchDiscovery();

  const {
    metricsByBranchId,
    isComputing: isComputingMatrix,
    error: matrixError
  } = useRouteMatrix(origin.location, branches, travelMode);

  const handleOriginResolved = useCallback((nextOrigin: OriginPoint) => {
    setOrigin(nextOrigin);
  }, []);

  const {
    query,
    setQuery,
    predictions,
    isSearching,
    isDropdownOpen,
    setIsDropdownOpen,
    error: autocompleteError,
    selectPrediction,
    submitManualAddress,
    clearSuggestions
  } = useOriginAutocomplete(origin.location, handleOriginResolved);

  const handleSelectPresetOrigin = useCallback(
    (preset: OriginPoint) => {
      setOrigin(preset);
      setQuery(preset.name);
      clearSuggestions();
    },
    [setQuery, clearSuggestions]
  );

  const handleToggleService = useCallback((tag: ServiceTag) => {
    setSelectedServices((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  }, []);

  const filteredBranches = useMemo(() => {
    const filtered = branches.filter((branch) => {
      if (typeFilter !== 'all' && branch.branchType !== typeFilter) {
        return false;
      }
      for (const reqService of selectedServices) {
        if (!branch.services.includes(reqService)) {
          return false;
        }
      }
      return true;
    });

    return [...filtered].sort((a, b) => {
      const durA =
        metricsByBranchId[a.id]?.durationMillis ?? Number.MAX_SAFE_INTEGER;
      const durB =
        metricsByBranchId[b.id]?.durationMillis ?? Number.MAX_SAFE_INTEGER;
      if (durA !== durB) {
        return durA - durB;
      }
      return a.name.localeCompare(b.name);
    });
  }, [branches, typeFilter, selectedServices, metricsByBranchId]);

  const fastestBranchId = useMemo(() => {
    if (filteredBranches.length === 0) {
      return null;
    }
    return filteredBranches[0].id;
  }, [filteredBranches]);

  const effectiveSelectedBranchId = useMemo(() => {
    if (!selectedBranchId) {
      return null;
    }
    return filteredBranches.some((b) => b.id === selectedBranchId)
      ? selectedBranchId
      : null;
  }, [filteredBranches, selectedBranchId]);

  const handleRouteToFastest = useCallback(() => {
    if (fastestBranchId) {
      setSelectedBranchId(fastestBranchId);
    }
  }, [fastestBranchId]);

  const handleClearSelection = useCallback(() => {
    setSelectedBranchId(null);
  }, []);

  const handleActiveRouteChange = useCallback(
    (
      nextRoute: ActiveRouteInfo | null,
      routingNow: boolean,
      err: string | null
    ) => {
      setActiveRoute(nextRoute);
      setIsRouting(routingNow);
      setRouteError(err);
    },
    []
  );

  return (
    <div className="app-shell">
      <HeaderBar
        origin={origin}
        onSelectPresetOrigin={handleSelectPresetOrigin}
        travelMode={travelMode}
        onChangeTravelMode={setTravelMode}
        onRouteToFastest={handleRouteToFastest}
        hasFastestBranch={fastestBranchId !== null}
        query={query}
        onQueryChange={setQuery}
        predictions={predictions}
        isSearching={isSearching}
        isDropdownOpen={isDropdownOpen}
        setIsDropdownOpen={setIsDropdownOpen}
        autocompleteError={autocompleteError}
        onSelectPrediction={selectPrediction}
        onSubmitSearch={submitManualAddress}
      />

      <main className="workspace">
        <Sidebar
          origin={origin}
          travelMode={travelMode}
          totalCount={branches.length}
          branches={filteredBranches}
          metricsByBranchId={metricsByBranchId}
          fastestBranchId={fastestBranchId}
          selectedBranchId={effectiveSelectedBranchId}
          activeRoute={activeRoute}
          isLoadingBranches={isLoadingBranches}
          branchError={branchError}
          onRetryDiscovery={retryDiscovery}
          isComputingMatrix={isComputingMatrix}
          matrixError={matrixError}
          isRouting={isRouting}
          routeError={routeError}
          typeFilter={typeFilter}
          onChangeTypeFilter={setTypeFilter}
          selectedServices={selectedServices}
          onToggleService={handleToggleService}
          onSelectBranch={setSelectedBranchId}
          onClearSelection={handleClearSelection}
        />

        <LocatorMap
          origin={origin}
          branches={filteredBranches}
          metricsByBranchId={metricsByBranchId}
          fastestBranchId={fastestBranchId}
          selectedBranchId={effectiveSelectedBranchId}
          travelMode={travelMode}
          onSelectBranch={setSelectedBranchId}
          onClearSelection={handleClearSelection}
          onActiveRouteChange={handleActiveRouteChange}
        />
      </main>
    </div>
  );
};

export function App() {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();
  const hasValidKey =
    Boolean(apiKey) && apiKey !== 'your_google_maps_api_key_here';

  if (!hasValidKey) {
    return (
      <div className="setup-screen">
        <div className="setup-card">
          <div className="setup-icon">
            <KeyRound size={28} aria-hidden="true" />
          </div>
          <h1>Configure Google Maps API Key</h1>
          <p>
            To run the NYC Multi-Branch Store, Kiosk &amp; ATM Locator, set{' '}
            <code>VITE_GOOGLE_MAPS_API_KEY</code> inside{' '}
            <code>.env.local</code>.
          </p>
          <ol className="setup-steps">
            <li>
              Copy <code>.env.example</code> to <code>.env.local</code>.
            </li>
            <li>
              Obtain a free prototyping{' '}
              <a
                href="https://mapsplatform.google.com/maps-demo-key?utm_campaign=gmp_git_agentsamples_v1.0.0"
                target="_blank"
                rel="noreferrer"
              >
                Maps Demo Key <ExternalLink size={12} aria-hidden="true" />
              </a>{' '}
              (no credit card required) or use a Google Cloud key with Maps JS,
              Places (New), Routes, and Geocoding enabled.
            </li>
            <li>
              Set <code>VITE_GOOGLE_MAPS_API_KEY=your_key</code> and restart the
              dev/preview server.
            </li>
          </ol>
        </div>
      </div>
    );
  }

  return (
    <APIProvider
      apiKey={apiKey}
      version="weekly"
      language="en"
      region="US"
    >
      <StoreLocatorWorkspace />
    </APIProvider>
  );
}

export default App;
