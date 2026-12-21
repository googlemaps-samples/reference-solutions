import {
  Clock,
  Coffee,
  DollarSign,
  Navigation,
  ShoppingBag,
  Star,
  Zap,
} from 'lucide-react';
import type {
  ActiveRouteInfo,
  BranchLocation,
  BranchType,
  OriginLocation,
  RouteMetrics,
  ServiceTag,
  TravelModeOption,
} from '../types/locator';
import {
  BRANCH_TYPE_META,
  formatTravelModeLabel,
  SERVICE_TAG_META,
} from '../types/locator';

interface BranchSidebarProps {
  origin: OriginLocation;
  travelMode: TravelModeOption;
  branches: BranchLocation[];
  totalBranchCount: number;
  isLoadingPlaces: boolean;
  placesError: string | null;
  isComputingMatrix: boolean;
  matrixNotice: string | null;
  metricsById: Record<string, RouteMetrics>;
  fastestBranchId: string | null;
  selectedBranchId: string | null;
  activeRoute: ActiveRouteInfo | null;
  routeError: string | null;
  selectedType: BranchType | 'all';
  onSelectType: (type: BranchType | 'all') => void;
  selectedServices: ServiceTag[];
  onToggleService: (service: ServiceTag) => void;
  onClearFilters: () => void;
  onSelectBranch: (branchId: string) => void;
}

function getTodayHoursText(weekdayDescriptions: string[]): string | null {
  if (!weekdayDescriptions || weekdayDescriptions.length === 0) {
    return null;
  }
  // JS getDay(): 0 = Sunday .. 6 = Saturday. Places API weekdayDescriptions: 0 = Monday .. 6 = Sunday.
  const jsDay = new Date().getDay();
  const placesIdx = jsDay === 0 ? 6 : jsDay - 1;
  return weekdayDescriptions[placesIdx] ?? weekdayDescriptions[0] ?? null;
}

function renderServiceIcon(tag: ServiceTag) {
  switch (tag) {
    case 'pickup':
      return <ShoppingBag size={12} aria-hidden="true" />;
    case 'coffee':
      return <Coffee size={12} aria-hidden="true" />;
    case 'cash':
      return <DollarSign size={12} aria-hidden="true" />;
    case 'open24':
      return <Clock size={12} aria-hidden="true" />;
  }
}

export function BranchSidebar({
  origin,
  travelMode,
  branches,
  totalBranchCount,
  isLoadingPlaces,
  placesError,
  isComputingMatrix,
  matrixNotice,
  metricsById,
  fastestBranchId,
  selectedBranchId,
  activeRoute,
  routeError,
  selectedType,
  onSelectType,
  selectedServices,
  onToggleService,
  onClearFilters,
  onSelectBranch,
}: BranchSidebarProps) {
  const fastestBranch = fastestBranchId
    ? branches.find((b) => b.id === fastestBranchId) ?? null
    : null;
  const fastestMetrics = fastestBranch ? metricsById[fastestBranch.id] : null;

  return (
    <aside className="branch-sidebar" aria-label="Branch locator controls and results">
      <div className="sidebar-controls">
        <div className="filter-section">
          <div className="filter-header-row">
            <span className="filter-label">Branch Type</span>
            <span className="results-count">
              {branches.length} of {totalBranchCount} NYC locations
            </span>
          </div>
          <div className="filter-chip-row" role="group" aria-label="Filter by branch type">
            <button
              type="button"
              data-testid="filter-type-all"
              className={`filter-chip ${selectedType === 'all' ? 'active' : ''}`}
              onClick={() => onSelectType('all')}
            >
              All
            </button>
            <button
              type="button"
              data-testid="filter-type-flagship"
              className={`filter-chip type-flagship ${
                selectedType === 'flagship' ? 'active' : ''
              }`}
              onClick={() => onSelectType('flagship')}
            >
              Flagship Store
            </button>
            <button
              type="button"
              data-testid="filter-type-kiosk"
              className={`filter-chip type-kiosk ${
                selectedType === 'kiosk' ? 'active' : ''
              }`}
              onClick={() => onSelectType('kiosk')}
            >
              Express Kiosk
            </button>
            <button
              type="button"
              data-testid="filter-type-atm"
              className={`filter-chip type-atm ${
                selectedType === 'atm' ? 'active' : ''
              }`}
              onClick={() => onSelectType('atm')}
            >
              24/7 ATM
            </button>
          </div>
        </div>

        <div className="filter-section">
          <span className="filter-label">Service &amp; Inventory Availability</span>
          <div
            className="filter-chip-row"
            role="group"
            aria-label="Filter by service availability"
          >
            {(Object.keys(SERVICE_TAG_META) as ServiceTag[]).map((tag) => {
              const meta = SERVICE_TAG_META[tag];
              const isActive = selectedServices.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  data-testid={meta.testId}
                  className={`service-toggle ${isActive ? 'active' : ''}`}
                  aria-pressed={isActive}
                  onClick={() => onToggleService(tag)}
                >
                  {renderServiceIcon(tag)}
                  <span>{meta.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div
          data-testid="route-summary-banner"
          className={`route-summary-banner ${activeRoute ? 'has-route' : ''}`}
        >
          {activeRoute ? (
            <div className="route-banner-content">
              <div className="route-banner-title-row">
                <span className="route-banner-eyebrow">
                  <Navigation size={13} aria-hidden="true" />
                  Active {formatTravelModeLabel(activeRoute.travelMode)} Route
                </span>
                <span className="route-banner-metrics">
                  {activeRoute.durationText} · {activeRoute.distanceText}
                </span>
              </div>
              <div className="route-banner-dest">
                From <strong>{origin.name}</strong> to{' '}
                <strong>{activeRoute.branchName}</strong>
              </div>
            </div>
          ) : fastestBranch && fastestMetrics ? (
            <div className="route-banner-content">
              <div className="route-banner-title-row">
                <span className="route-banner-eyebrow">
                  <Zap size={13} aria-hidden="true" />
                  Fastest Nearby ({formatTravelModeLabel(travelMode)})
                </span>
                <span className="route-banner-metrics">
                  {fastestMetrics.durationText} · {fastestMetrics.distanceText}
                </span>
              </div>
              <div className="route-banner-dest">
                <strong>{fastestBranch.name}</strong> — click any branch or
                &ldquo;Route to Fastest&rdquo; to draw directions.
              </div>
            </div>
          ) : (
            <div className="route-banner-content">
              <div className="route-banner-dest">
                {isLoadingPlaces
                  ? 'Discovering live NYC branches via Places API (New)...'
                  : isComputingMatrix
                    ? `Calculating ${formatTravelModeLabel(travelMode).toLowerCase()} travel times from ${origin.name}...`
                    : `Showing NYC branches near ${origin.name}.`}
              </div>
            </div>
          )}

          {matrixNotice && (
            <div className="route-banner-notice">{matrixNotice}</div>
          )}
          {routeError && (
            <div className="route-banner-error" role="status">
              {routeError}
            </div>
          )}
        </div>
      </div>

      <div data-testid="branch-list" className="branch-list">
        {isLoadingPlaces ? (
          <div className="sidebar-status-box">
            <div className="loading-spinner" aria-hidden="true" />
            <p>Loading live Manhattan stores, espresso kiosks, and 24/7 ATMs...</p>
          </div>
        ) : placesError ? (
          <div className="sidebar-status-box error" role="alert">
            <p>{placesError}</p>
          </div>
        ) : branches.length === 0 ? (
          <div className="sidebar-status-box">
            <p>No NYC branches match your active type and service filters.</p>
            <button
              type="button"
              className="btn-secondary"
              onClick={onClearFilters}
            >
              Reset Filters
            </button>
          </div>
        ) : (
          branches.map((branch) => {
            const typeMeta = BRANCH_TYPE_META[branch.branchType];
            const metrics = metricsById[branch.id];
            const isFastest = branch.id === fastestBranchId;
            const isSelected = branch.id === selectedBranchId;
            const todayHours = getTodayHoursText(branch.weekdayDescriptions);

            return (
              <button
                key={branch.id}
                type="button"
                data-testid="branch-card"
                className={`branch-card ${isSelected ? 'selected' : ''} ${
                  isFastest ? 'fastest' : ''
                }`}
                onClick={() => onSelectBranch(branch.id)}
              >
                <div className="branch-card-top">
                  <span
                    className="branch-type-badge"
                    style={{
                      color: typeMeta.color,
                      backgroundColor: typeMeta.bgTint,
                      borderColor: typeMeta.borderTint,
                    }}
                  >
                    {typeMeta.label}
                  </span>

                  {isFastest && (
                    <span
                      data-testid="fastest-branch-badge"
                      className="fastest-branch-badge"
                    >
                      <Zap size={11} aria-hidden="true" />
                      Fastest Nearby
                    </span>
                  )}
                </div>

                <h3 className="branch-card-name">{branch.name}</h3>
                <p className="branch-card-address">{branch.address}</p>

                <div className="branch-metrics-row">
                  <div className="branch-eta-group">
                    <span data-testid="branch-eta" className="branch-eta">
                      {metrics
                        ? metrics.durationText
                        : isComputingMatrix
                          ? 'Calculating...'
                          : '—'}
                    </span>
                    <span
                      data-testid="branch-distance"
                      className="branch-distance"
                    >
                      {metrics ? metrics.distanceText : ''}
                    </span>
                  </div>

                  {branch.rating !== null && (
                    <span className="branch-rating">
                      <Star
                        size={13}
                        className="rating-star"
                        aria-hidden="true"
                      />
                      <span>{branch.rating.toFixed(1)}</span>
                      {branch.userRatingCount !== null && (
                        <span className="rating-count">
                          ({branch.userRatingCount.toLocaleString()})
                        </span>
                      )}
                    </span>
                  )}
                </div>

                {todayHours && (
                  <div className="branch-hours">
                    <Clock size={12} aria-hidden="true" />
                    <span>{todayHours}</span>
                  </div>
                )}

                <div className="branch-service-tags">
                  {branch.services.map((tag) => (
                    <span key={tag} className="branch-service-pill">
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
  );
}
