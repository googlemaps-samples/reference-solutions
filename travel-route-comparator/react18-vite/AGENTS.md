# AGENTS.md — Coding Agent Guardrails (`react18-vite`)

This workspace contains the standalone **React 18 + Vite + TypeScript** (`@vis.gl/react-google-maps`) implementation of the **Multi-Modal Commute Comparator & Trail Elevation Tracker**.

## Modern Google Maps Platform APIs Used

- **Maps JavaScript API (`maps`, `core`, `marker`)**:
  - `@vis.gl/react-google-maps` `<APIProvider>`, `<Map>` (aliased as `GoogleMap` to avoid shadowing `globalThis.Map`), `<AdvancedMarker>`, `<Pin>`, and `<Polyline>`.
  - `mapId="DEMO_MAP_ID"` and `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}` on `<Map>`.
  - `google.maps.BicyclingLayer` managed via `useRef` when Cycling mode is active.
- **Places API (New) (`places`)**:
  - `Place.searchByText` for resolving the seeded Denver & Boulder endpoints live at runtime.
  - `PlaceAutocompleteElement` (`<gmp-place-autocomplete>`) mounted imperatively via `useRef` + `useEffect` (React 18 requirement) listening to `gmp-select` (`event.placePrediction.toPlace()` + `place.fetchFields()`).
- **Routes API (`routes`)**:
  - `Route.computeRoutes` with `fields`, `computeAlternativeRoutes: true`, `routeModifiers` (`avoidTolls`, `avoidHighways`), `extraComputations` (`FUEL_CONSUMPTION`, `TOLLS`), and `requestedReferenceRoutes: ['FUEL_EFFICIENT']` (for `DRIVING` mode only), plus `internalUsageAttributionIds: ['gmp_git_agentsamples_v1.0.0']`.
- **Elevation API (`elevation`)**:
  - `ElevationService.getElevationAlongPath` sampling 64 equidistant points along downsampled Cycling and Walking route paths.

## Key Implementation Files

- [package.json](package.json) — Pinned React `18.3.1`, `@vis.gl/react-google-maps`, `@types/google.maps`, TypeScript, and Vite config.
- [src/App.tsx](src/App.tsx) — `<APIProvider>` setup reading `import.meta.env.VITE_GOOGLE_MAPS_API_KEY` and loading required libraries.
- [src/components/RouteComparatorApp.tsx](src/components/RouteComparatorApp.tsx) — Main split-screen state orchestration, StrictMode-safe request deduplication, mode switching, and preference toggles.
- [src/components/PlaceAutocompleteField.tsx](src/components/PlaceAutocompleteField.tsx) — Imperative React 18 wrapper for `PlaceAutocompleteElement` and `gmp-select`.
- [src/components/RouteMapView.tsx](src/components/RouteMapView.tsx) — Vector map, route polylines, `BicyclingLayer`, `AdvancedMarker` pins, and synchronized elevation hover marker.
- [src/components/ElevationProfilePanel.tsx](src/components/ElevationProfilePanel.tsx) — Interactive SVG elevation & slope profile chart and KPI readout.
- [src/services/routeService.ts](src/services/routeService.ts) — Typed wrappers for `Place.searchByText`, `Route.computeRoutes`, and `ElevationService.getElevationAlongPath`.
- [src/utils/formatters.ts](src/utils/formatters.ts) — Path downsampling, distance/duration formatting, and cumulative elevation gain/slope math.
- [src/styles/app.css](src/styles/app.css) — Viewport-locked split-screen layout (`height: 100vh; overflow: hidden`) and responsive mobile rules.

## Strict Zero-Deprecation & Security Rules for Future Agents

1. **NEVER introduce legacy/deprecated APIs:**
   - Do NOT use `google.maps.Marker` or `@vis.gl/react-google-maps`'s legacy `<Marker>` — always use `<AdvancedMarker>` / `AdvancedMarkerElement`.
   - Do NOT use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` — always use `Route.computeRoutes`.
   - Do NOT use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService` — always use `PlaceAutocompleteElement` (`gmp-select`, NEVER `gmp-placeselect`) and `Place`.
   - Do NOT use `google.maps.visualization.HeatmapLayer` or `google.maps.drawing`.
   - Do NOT install banned wrapper packages (`@react-google-maps/api`, `google-map-react`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, `@googlemaps/extended-component-library`).
   - Do NOT install `@googlemaps/react` (requires React 19+).
2. **NEVER call `googleapis.com` REST endpoints via raw browser `fetch()`** — use the Maps JS SDK libraries loaded through `APIProvider` / `useMapsLibrary`.
3. **NEVER hardcode API keys** in source files or `.env.example`, and NEVER use `innerHTML` / `outerHTML` / `document.write` / `insertAdjacentHTML`.
4. **Preserve React 18 `<StrictMode>` request deduplication** (`inFlightRef` + primitive `useEffect` dependencies) to prevent duplicate API calls or retry loops.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `travel-route-comparator` — Multi-Modal Commute Comparator & Trail Elevation Tracker (Travel, Navigation & Itineraries)
- **Framework:** `react18-vite` (React 18 + Vite + TypeScript (@vis.gl/react-google-maps))
- **Transport Mode:** Client JS SDK
- **API Key Tier:** Billed Google Cloud key required (Elevation API (REST))
- **Environment Variable:** `VITE_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `elevation`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** None

### Key Implementation Files

- **Map & Markers:** [`src/components/RouteMapView.tsx`](./src/components/RouteMapView.tsx)
- **Places, Routes & Geo Services:** [`src/components/PlaceAutocompleteField.tsx`](./src/components/PlaceAutocompleteField.tsx), [`src/services/routeService.ts`](./src/services/routeService.ts)
- **App Entry & Config:** [`index.html`](./index.html), [`src/App.tsx`](./src/App.tsx), [`vite.config.ts`](./vite.config.ts)

### Verified Commands

```bash
# Install
npm install --no-audit --no-fund
# Typecheck
npx tsc --noEmit
# Build
npm run build
# Serve (loopback 127.0.0.1)
npx vite preview --host 127.0.0.1 --port 4179 --strictPort
```

### Navigation & Sibling Implementations

- **Parent Solution:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../verification_report.md`](../verification_report.md)
- **Catalog Routers:** [`../../AGENTS.md`](../../AGENTS.md) · [`../../BY_API.md`](../../BY_API.md) · [`../../BY_FRAMEWORK.md`](../../BY_FRAMEWORK.md) · [`../../INDEX.md`](../../INDEX.md)
- **Other Frameworks:** [`static-vanilla-js`](../static-vanilla-js/AGENTS.md), [`react-vite`](../react-vite/AGENTS.md), [`nextjs`](../nextjs/AGENTS.md), [`sveltekit`](../sveltekit/AGENTS.md), [`vue-vite`](../vue-vite/AGENTS.md), [`angular`](../angular/AGENTS.md), [`python-fastapi`](../python-fastapi/AGENTS.md), [`nodejs-web`](../nodejs-web/AGENTS.md)
<!-- END GMP-AGENT-REFERENCE -->
