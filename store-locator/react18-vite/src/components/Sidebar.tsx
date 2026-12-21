import React from 'react';
import {
  Banknote,
  Clock,
  Coffee,
  Loader2,
  MapPin,
  Navigation,
  RefreshCw,
  ShoppingBag,
  Star,
  Store,
  X,
  Zap
} from 'lucide-react';
import type {
  ActiveRouteInfo,
  BranchLocation,
  BranchType,
  OriginPoint,
  RouteMetrics,
  ServiceTag,
  TravelModeKey
} from '../types/locator';
import {
  BRANCH_TYPE_META,
  getTodayHoursLabel,
  SERVICE_TAG_META
} from '../utils/branchClassifier';

interface SidebarProps {
  origin: OriginPoint;
  travelMode: TravelModeKey;
  totalCount: number;
  branches: BranchLocation[];
  metricsByBranchId: Record<string, RouteMetrics>;
  fastestBranchId: string | null;
  selectedBranchId: string | null;
  activeRoute: ActiveRouteInfo | null;
  isLoadingBranches: boolean;
  branchError: string | null;
  onRetryDiscovery: () => void;
  isComputingMatrix: boolean;
  matrixError: string | null;
  isRouting: boolean;
  routeError: string | null;
  typeFilter: BranchType | 'all';
  onChangeTypeFilter: (next: BranchType | 'all') => void;
  selectedServices: ServiceTag[];
  onToggleService: (tag: ServiceTag) => void;
  onSelectBranch: (branchId: string) => void;
  onClearSelection: () => void;
}

const SERVICE_ICONS: Record<ServiceTag, React.ReactNode> = {
  pickup: <ShoppingBag size={12} aria-hidden="true" />,
  coffee: <Coffee size={12} aria-hidden="true" />,
  cash: <Banknote size={12} aria-hidden="true" />,
  open24: <Clock size={12} aria-hidden="true" />
};

function getBranchTypeIcon(type: BranchType) {
  switch (type) {
    case 'flagship':
      return <Store size={13} aria-hidden="true" />;
    case 'kiosk':
      return <Coffee size={13} aria-hidden="true" />;
    case 'atm':
      return <Banknote size={13} aria-hidden="true" />;
  }
}

function getTravelModeLabel(mode: TravelModeKey): string {
  switch (mode) {
    case 'WALK':
      return 'Walking';
    case 'TRANSIT':
      return 'Transit';
    case 'DRIVE':
    default:
      return 'Driving';
  }
}

export const Sidebar: React.FC<SidebarProps> = ({
  origin,
  travelMode,
  totalCount,
  branches,
  metricsByBranchId,
  fastestBranchId,
  selectedBranchId,
  activeRoute,
  isLoadingBranches,
  branchError,
  onRetryDiscovery,
  isComputingMatrix,
  matrixError,
  isRouting,
  routeError,
  typeFilter,
  onChangeTypeFilter,
  selectedServices,
  onToggleService,
  onSelectBranch,
  onClearSelection
}) => {
  const selectedBranch =
    branches.find((b) => b.id === selectedBranchId) ?? null;
  const fastestBranch =
    branches.find((b) => b.id === fastestBranchId) ?? null;
  const fastestMetrics = fastestBranch
    ? metricsByBranchId[fastestBranch.id]
    : undefined;
  const selectedMetrics = selectedBranch
    ? metricsByBranchId[selectedBranch.id]
    : undefined;

  return (
    <aside className="sidebar" aria-label="NYC branch filters and results">
      <div className="sidebar-controls">
        <div className="origin-status-row">
          <div className="origin-status-label">
            <MapPin size={14} className="origin-pin-icon" aria-hidden="true" />
            <span>
              From <strong>{origin.name}</strong>
            </span>
          </div>
          <span className="branch-count-pill">
            {branches.length} of {totalCount} shown
          </span>
        </div>

        <div className="filter-section">
          <div className="filter-label">Branch Type</div>
          <div className="filter-chips-row">
            <button
              type="button"
              data-testid="filter-type-all"
              className={`filter-chip ${typeFilter === 'all' ? 'is-active' : ''}`}
              onClick={() => onChangeTypeFilter('all')}
            >
              All Types
            </button>
            <button
              type="button"
              data-testid="filter-type-flagship"
              className={`filter-chip ${typeFilter === 'flagship' ? 'is-active flagship' : ''}`}
              onClick={() => onChangeTypeFilter('flagship')}
            >
              Flagship Store
            </button>
            <button
              type="button"
              data-testid="filter-type-kiosk"
              className={`filter-chip ${typeFilter === 'kiosk' ? 'is-active kiosk' : ''}`}
              onClick={() => onChangeTypeFilter('kiosk')}
            >
              Express Kiosk
            </button>
            <button
              type="button"
              data-testid="filter-type-atm"
              className={`filter-chip ${typeFilter === 'atm' ? 'is-active atm' : ''}`}
              onClick={() => onChangeTypeFilter('atm')}
            >
              24/7 ATM
            </button>
          </div>
        </div>

        <div className="filter-section">
          <div className="filter-label">Product &amp; Service Availability</div>
          <div className="service-chips-row">
            {(Object.keys(SERVICE_TAG_META) as ServiceTag[]).map((tag) => {
              const active = selectedServices.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  data-testid={`filter-service-${tag}`}
                  className={`service-chip ${active ? 'is-active' : ''}`}
                  aria-pressed={active}
                  onClick={() => onToggleService(tag)}
                >
                  {SERVICE_ICONS[tag]}
                  <span>{SERVICE_TAG_META[tag].label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div
          className={`route-summary-banner ${selectedBranch ? 'has-selection' : ''}`}
          data-testid="route-summary-banner"
        >
          {selectedBranch ? (
            <div className="route-banner-content">
              <div className="route-banner-top">
                <div className="route-banner-title-group">
                  <span className="route-banner-kicker">
                    <Navigation size={12} aria-hidden="true" />
                    {getTravelModeLabel(travelMode)} Route Active
                  </span>
                  <strong className="route-banner-name">
                    {selectedBranch.name}
                  </strong>
                </div>
                <button
                  type="button"
                  className="clear-route-btn"
                  onClick={onClearSelection}
                  title="Clear active route"
                  aria-label="Clear active route"
                >
                  <X size={14} />
                </button>
              </div>
              <div className="route-banner-metrics">
                {isRouting ? (
                  <span className="route-loading-inline">
                    <Loader2 size={13} className="spin" aria-hidden="true" />
                    Calculating route...
                  </span>
                ) : activeRoute ? (
                  <>
                    <span className="metric-pill strong">
                      {activeRoute.durationText}
                    </span>
                    <span className="metric-pill">
                      {activeRoute.distanceText}
                    </span>
                    <span className="metric-mode-note">
                      {BRANCH_TYPE_META[selectedBranch.branchType].label}
                    </span>
                  </>
                ) : selectedMetrics ? (
                  <>
                    <span className="metric-pill strong">
                      {selectedMetrics.durationText}
                    </span>
                    <span className="metric-pill">
                      {selectedMetrics.distanceText}
                    </span>
                  </>
                ) : null}
              </div>
              {routeError && (
                <div className="route-banner-warning">{routeError}</div>
              )}
            </div>
          ) : fastestBranch && fastestMetrics ? (
            <div className="route-banner-content">
              <div className="route-banner-top">
                <div className="route-banner-title-group">
                  <span className="route-banner-kicker fastest">
                    <Zap size={12} aria-hidden="true" />
                    Fastest Nearby ({getTravelModeLabel(travelMode)})
                  </span>
                  <strong className="route-banner-name">
                    {fastestBranch.name}
                  </strong>
                </div>
                <button
                  type="button"
                  className="banner-route-cta"
                  onClick={() => onSelectBranch(fastestBranch.id)}
                >
                  Show Route
                </button>
              </div>
              <div className="route-banner-metrics">
                <span className="metric-pill strong">
                  {fastestMetrics.durationText}
                </span>
                <span className="metric-pill">
                  {fastestMetrics.distanceText}
                </span>
                <span className="metric-mode-note">
                  {BRANCH_TYPE_META[fastestBranch.branchType].label}
                </span>
              </div>
            </div>
          ) : (
            <div className="route-banner-placeholder">
              {isLoadingBranches
                ? 'Loading live NYC branches via Places API (New)...'
                : isComputingMatrix
                  ? 'Calculating road travel matrix...'
                  : 'Select any branch below to view route and ETA.'}
            </div>
          )}
        </div>

        {matrixError && (
          <div className="sidebar-notice" role="status">
            {matrixError}
          </div>
        )}
      </div>

      <div className="branch-list" data-testid="branch-list">
        {isLoadingBranches ? (
          <div className="list-empty-state">
            <Loader2 size={24} className="spin" aria-hidden="true" />
            <p>Searching live NYC stores, kiosks, and 24/7 ATMs...</p>
          </div>
        ) : branchError ? (
          <div className="list-empty-state is-error">
            <p>{branchError}</p>
            <button
              type="button"
              className="retry-btn"
              onClick={onRetryDiscovery}
            >
              <RefreshCw size={14} aria-hidden="true" />
              Retry Places Search
            </button>
          </div>
        ) : branches.length === 0 ? (
          <div className="list-empty-state">
            <p>No branches match the active type and service filters.</p>
            <button
              type="button"
              className="retry-btn"
              onClick={() => onChangeTypeFilter('all')}
            >
              Reset Type Filter
            </button>
          </div>
        ) : (
          branches.map((branch) => {
            const metrics = metricsByBranchId[branch.id];
            const isSelected = branch.id === selectedBranchId;
            const isFastest = branch.id === fastestBranchId;
            const typeMeta = BRANCH_TYPE_META[branch.branchType];
            const todayHours = getTodayHoursLabel(branch.weekdayDescriptions);

            return (
              <button
                key={branch.id}
                type="button"
                data-testid="branch-card"
                className={`branch-card ${isSelected ? 'is-selected' : ''} ${isFastest ? 'is-fastest' : ''}`}
                onClick={() => onSelectBranch(branch.id)}
              >
                <div className="branch-card-header">
                  <div className="branch-badges">
                    <span
                      className={`type-badge type-${branch.branchType}`}
                      style={{
                        color: typeMeta.color,
                        backgroundColor: typeMeta.bgTint
                      }}
                    >
                      {getBranchTypeIcon(branch.branchType)}
                      <span>{typeMeta.label}</span>
                    </span>
                    {isFastest && (
                      <span
                        className="fastest-badge"
                        data-testid="fastest-branch-badge"
                      >
                        <Zap size={11} aria-hidden="true" />
                        Fastest
                      </span>
                    )}
                  </div>

                  <div className="branch-travel-metrics">
                    <span
                      className="branch-eta"
                      data-testid="branch-eta"
                    >
                      {metrics
                        ? metrics.durationText
                        : isComputingMatrix
                          ? '...'
                          : '—'}
                    </span>
                    <span
                      className="branch-distance"
                      data-testid="branch-distance"
                    >
                      {metrics ? metrics.distanceText : '—'}
                    </span>
                  </div>
                </div>

                <div className="branch-card-title">{branch.name}</div>
                <div className="branch-card-address">{branch.address}</div>

                <div className="branch-card-meta">
                  {branch.rating !== null && (
                    <span className="branch-rating">
                      <Star size={12} fill="currentColor" aria-hidden="true" />
                      <span>{branch.rating.toFixed(1)}</span>
                      {branch.userRatingCount !== null && (
                        <span className="rating-count">
                          ({branch.userRatingCount})
                        </span>
                      )}
                    </span>
                  )}
                  {todayHours && (
                    <span className="branch-hours" title={todayHours}>
                      {todayHours}
                    </span>
                  )}
                </div>

                <div className="branch-services-row">
                  {branch.services.map((tag) => (
                    <span key={tag} className="branch-service-tag">
                      {SERVICE_ICONS[tag]}
                      <span>{SERVICE_TAG_META[tag].label}</span>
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
};
