'use client';

import { useState, type FormEvent } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudRain,
  Compass,
  Loader2,
  MapPin,
  Mountain,
  Navigation,
  Search,
  ShieldCheck,
  Star,
  Wind,
} from 'lucide-react';
import { formatDistanceLabel } from '@/lib/geo-avoidance';
import type {
  EmergencyShelter,
  EnrichedLocationTelemetry,
  EvacuationRouteSummary,
  IncidentCategory,
} from '@/types/hazard';

interface CivicControlSidebarProps {
  telemetry: EnrichedLocationTelemetry;
  incidentCategory: IncidentCategory;
  incidentSeverity: number;
  incidentNotes: string;
  onIncidentCategoryChange: (category: IncidentCategory) => void;
  onIncidentSeverityChange: (severity: number) => void;
  onIncidentNotesChange: (notes: string) => void;
  onSubmitIncident: () => void;
  lastSubmittedId: string | null;
  totalIncidentCount: number;
  routeSummary: EvacuationRouteSummary | null;
  routeLoading: boolean;
  routeError: string | null;
  avoidFloodZones: boolean;
  onToggleAvoidFlood: (next: boolean) => void;
  shelters: EmergencyShelter[];
  sheltersLoading: boolean;
  sheltersError: string | null;
  shelterQuery: string;
  onShelterQueryChange: (q: string) => void;
  onSearchShelters: (queryOverride?: string) => void;
  selectedShelterId: string | null;
  onRouteToShelter: (shelter: EmergencyShelter) => void;
}

const INCIDENT_CATEGORIES: IncidentCategory[] = [
  'Street Flooding',
  'Coastal Storm Surge',
  'Downed Power Line',
  'Blocked Storm Drain',
  'Wind Debris / Tree Down',
];

export function CivicControlSidebar({
  telemetry,
  incidentCategory,
  incidentSeverity,
  incidentNotes,
  onIncidentCategoryChange,
  onIncidentSeverityChange,
  onIncidentNotesChange,
  onSubmitIncident,
  lastSubmittedId,
  totalIncidentCount,
  routeSummary,
  routeLoading,
  routeError,
  avoidFloodZones,
  onToggleAvoidFlood,
  shelters,
  sheltersLoading,
  sheltersError,
  shelterQuery,
  onShelterQueryChange,
  onSearchShelters,
  selectedShelterId,
  onRouteToShelter,
}: CivicControlSidebarProps) {
  const [stepsExpanded, setStepsExpanded] = useState(false);

  const handleIncidentFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmitIncident();
  };

  const handleShelterFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSearchShelters();
  };

  return (
    <div className="flex flex-col gap-3 p-3">
      {/* [A] Civic Incident Reporter */}
      <section
        id="incident-report-panel"
        data-testid="incident-report-panel"
        className="rounded-xl border border-slate-800 bg-slate-900/90 p-3.5 shadow-lg"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5">
              <AlertOctagon className="h-4 w-4 text-rose-400" />
              <h2 className="text-sm font-semibold text-white">Civic Incident Reporter</h2>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Click anywhere on the map to auto-fill address, elevation &amp; live weather.
            </p>
          </div>
          <span className="shrink-0 rounded-full bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-sky-300">
            {totalIncidentCount} reports
          </span>
        </div>

        {/* Coordinate & Flood Zone Banner */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 rounded-lg border border-slate-800 bg-slate-950/80 px-2.5 py-1.5 text-[11px]">
          <span className="inline-flex items-center gap-1 font-mono text-slate-300">
            <MapPin className="h-3.5 w-3.5 text-rose-400" />
            {telemetry.lat.toFixed(4)}, {telemetry.lng.toFixed(4)}
          </span>
          {telemetry.insideFloodZone ? (
            <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-semibold text-rose-300">
              Inside {telemetry.insideFloodZone.riskLevel} Flood Zone
            </span>
          ) : (
            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
              Outside Active Flood Zones
            </span>
          )}
        </div>

        {/* Auto-Enriched Telemetry Grid */}
        <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px]">
          <div className="col-span-2 rounded-lg border border-slate-800/90 bg-slate-950/60 p-2">
            <div className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
              Reverse-Geocoded Address
            </div>
            <div className="mt-0.5 font-medium text-slate-100">
              {telemetry.loading ? (
                <span className="inline-flex items-center gap-1.5 text-slate-400">
                  <Loader2 className="h-3 w-3 animate-spin" /> Resolving street address...
                </span>
              ) : (
                telemetry.address
              )}
            </div>
          </div>

          <div className="rounded-lg border border-slate-800/90 bg-slate-950/60 p-2">
            <div className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-slate-400">
              <Mountain className="h-3 w-3 text-amber-400" />
              Elevation
            </div>
            <div className="mt-0.5 font-semibold text-slate-100">
              {telemetry.loading
                ? 'Loading...'
                : telemetry.elevationMeters !== null
                  ? `${telemetry.elevationMeters.toFixed(2)} m ASL`
                  : 'Unavailable'}
            </div>
          </div>

          <div className="rounded-lg border border-slate-800/90 bg-slate-950/60 p-2">
            <div className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-slate-400">
              <Wind className="h-3 w-3 text-sky-400" />
              Wind &amp; Gusts
            </div>
            <div className="mt-0.5 font-semibold text-slate-100">
              {telemetry.loading
                ? 'Loading...'
                : telemetry.weather?.windSpeedKmh !== null && telemetry.weather
                  ? `${telemetry.weather.windSpeedKmh} km/h${
                      telemetry.weather.windGustKmh
                        ? ` (gust ${telemetry.weather.windGustKmh})`
                        : ''
                    }`
                  : 'Unavailable'}
            </div>
          </div>

          <div className="col-span-2 flex items-center justify-between rounded-lg border border-slate-800/90 bg-slate-950/60 px-2.5 py-1.5">
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              <CloudRain className="h-3.5 w-3.5 text-cyan-400" />
              {telemetry.weather
                ? `${telemetry.weather.conditionText}${
                    telemetry.weather.temperatureC !== null
                      ? ` • ${telemetry.weather.temperatureC.toFixed(1)}°C`
                      : ''
                  }`
                : telemetry.loading
                  ? 'Fetching live Weather API conditions...'
                  : 'Weather telemetry unavailable'}
            </span>
            {telemetry.weather?.precipitationPercent !== null && telemetry.weather && (
              <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-300">
                {telemetry.weather.precipitationPercent}% precip
              </span>
            )}
          </div>
        </div>

        {telemetry.errors.length > 0 && (
          <p className="mt-2 rounded border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[10px] text-amber-200">
            {telemetry.errors[0]}
          </p>
        )}

        {/* Incident Submission Form */}
        <form onSubmit={handleIncidentFormSubmit} className="mt-3 space-y-2">
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label
                htmlFor="incident-type-select"
                className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-slate-400"
              >
                Hazard Type
              </label>
              <select
                id="incident-type-select"
                data-testid="incident-type-select"
                value={incidentCategory}
                onChange={(e) => onIncidentCategoryChange(e.target.value as IncidentCategory)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
              >
                {INCIDENT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="incident-severity-select"
                className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-slate-400"
              >
                Severity
              </label>
              <select
                id="incident-severity-select"
                value={incidentSeverity}
                onChange={(e) => onIncidentSeverityChange(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
              >
                <option value={5}>5 - Critical</option>
                <option value={4}>4 - High</option>
                <option value={3}>3 - Moderate</option>
                <option value={2}>2 - Low</option>
                <option value={1}>1 - Minor</option>
              </select>
            </div>
          </div>

          <input
            type="text"
            value={incidentNotes}
            onChange={(e) => onIncidentNotesChange(e.target.value)}
            placeholder="Optional field note (e.g., water depth, blocked lane)"
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
          />

          <button
            id="incident-submit-btn"
            data-testid="incident-submit-btn"
            type="submit"
            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-rose-500"
          >
            <AlertOctagon className="h-3.5 w-3.5" />
            Log Hazard Report to Heatmap
          </button>

          {lastSubmittedId && (
            <p className="flex items-center gap-1 text-[11px] font-medium text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Report added to live hazard heatmap.
            </p>
          )}
        </form>
      </section>

      {/* [B] Safe Shelter Evacuation Route Summary */}
      <section
        id="route-summary-card"
        data-testid="route-summary-card"
        className="rounded-xl border border-slate-800 bg-slate-900/90 p-3.5 shadow-lg"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Navigation className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-semibold text-white">Evacuation Route Summary</h2>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-300">
            <input
              id="avoid-flood-toggle"
              data-testid="avoid-flood-toggle"
              type="checkbox"
              checked={avoidFloodZones}
              onChange={(e) => onToggleAvoidFlood(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-600 bg-slate-950 text-emerald-500 focus:ring-emerald-500"
            />
            <span>Avoid Flood Zones</span>
          </label>
        </div>

        {routeLoading ? (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-300">
            <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
            Calculating flood-polygon-verified evacuation route...
          </div>
        ) : routeError ? (
          <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-200">
            {routeError}
          </div>
        ) : routeSummary ? (
          <div className="mt-2.5 space-y-2">
            <div className="rounded-lg border border-slate-800 bg-slate-950/75 p-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">
                    Target Shelter
                  </div>
                  <div className="text-xs font-semibold text-white">
                    {routeSummary.shelter.name}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold text-emerald-400">
                    {routeSummary.durationLabel}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {formatDistanceLabel(routeSummary.distanceMeters)}
                  </div>
                </div>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {!routeSummary.intersectsFloodZone ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                    <ShieldCheck className="h-3 w-3" />
                    {routeSummary.bypassDetourApplied
                      ? 'Detour Applied — Flood Zone Bypassed'
                      : 'Verified Clear — 0 Flood Intersections'}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                    <AlertOctagon className="h-3 w-3" />
                    Crosses {routeSummary.intersectedZones.join(', ')}
                  </span>
                )}
              </div>
            </div>

            {routeSummary.steps.length > 0 && (
              <div>
                <button
                  type="button"
                  onClick={() => setStepsExpanded((prev) => !prev)}
                  className="flex w-full items-center justify-between rounded-lg border border-slate-800 bg-slate-950/50 px-2.5 py-1.5 text-[11px] font-medium text-slate-300 hover:bg-slate-800/70"
                >
                  <span>Turn-by-Turn Maneuvers ({routeSummary.steps.length})</span>
                  {stepsExpanded ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
                {stepsExpanded && (
                  <ol className="mt-1.5 max-h-40 space-y-1 overflow-y-auto rounded-lg border border-slate-800 bg-slate-950/70 p-2 text-[11px] text-slate-300">
                    {routeSummary.steps.map((step, idx) => (
                      <li key={`${idx}-${step.distanceMeters}`} className="flex justify-between gap-2 border-b border-slate-800/70 pb-1 last:border-none last:pb-0">
                        <span>
                          {idx + 1}. {step.instruction}
                        </span>
                        <span className="shrink-0 font-mono text-[10px] text-slate-400">
                          {step.distanceMeters} m
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            )}
          </div>
        ) : (
          <p className="mt-2.5 text-xs text-slate-400">
            Select any shelter below or click &ldquo;Find Safe Shelter&rdquo; to compute an evacuation route.
          </p>
        )}
      </section>

      {/* [C] Live Nearby Emergency Shelters List */}
      <section className="rounded-xl border border-slate-800 bg-slate-900/90 p-3.5 shadow-lg">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Compass className="h-4 w-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-white">Nearby Emergency Shelters</h2>
          </div>
          <span className="text-[10px] text-slate-400">Places API (New)</span>
        </div>

        <form onSubmit={handleShelterFormSubmit} className="mt-2.5 flex gap-1.5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
            <input
              id="shelter-search-input"
              data-testid="shelter-search-input"
              type="text"
              value={shelterQuery}
              onChange={(e) => onShelterQueryChange(e.target.value)}
              placeholder="Search hospitals or community centers..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 py-1.5 pl-8 pr-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={sheltersLoading}
            className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:bg-slate-700 disabled:opacity-50"
          >
            Search
          </button>
        </form>

        {sheltersError && (
          <div className="mt-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2 text-[11px] text-amber-200">
            {sheltersError}
          </div>
        )}

        <ul id="shelter-list" data-testid="shelter-list" className="mt-2.5 space-y-2">
          {sheltersLoading && shelters.length === 0 ? (
            <li className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-xs text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin text-sky-400" />
              Searching Miami hospitals &amp; community centers...
            </li>
          ) : shelters.length === 0 ? (
            <li className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-xs text-slate-400">
              No shelters loaded yet. Click &ldquo;Find Safe Shelter&rdquo; to query nearby facilities.
            </li>
          ) : (
            shelters.map((shelter) => {
              const isSelected = shelter.id === selectedShelterId;
              return (
                <li
                  key={shelter.id}
                  className={`rounded-lg border p-2.5 transition ${
                    isSelected
                      ? 'border-emerald-500/70 bg-emerald-950/30'
                      : 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            shelter.categoryLabel === 'Hospital'
                              ? 'bg-sky-500/20 text-sky-300'
                              : 'bg-teal-500/20 text-teal-300'
                          }`}
                        >
                          {shelter.categoryLabel}
                        </span>
                        {shelter.insideFloodZone && (
                          <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300">
                            In Flood Zone
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1 truncate text-xs font-semibold text-white">
                        {shelter.name}
                      </h3>
                      <p className="mt-0.5 truncate text-[11px] text-slate-400">
                        {shelter.address}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-slate-400">
                        {shelter.rating !== null && (
                          <span className="inline-flex items-center gap-0.5 text-amber-300">
                            <Star className="h-3 w-3 fill-amber-300" />
                            {shelter.rating.toFixed(1)} ({shelter.userRatingCount ?? 0})
                          </span>
                        )}
                        <span>{formatDistanceLabel(shelter.distanceMetersFromOrigin)} away</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRouteToShelter(shelter)}
                      className={`shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                        isSelected
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-sky-600 text-white hover:bg-sky-500'
                      }`}
                    >
                      Route Here
                    </button>
                  </div>
                </li>
              );
            })
          )}
        </ul>
      </section>
    </div>
  );
}
