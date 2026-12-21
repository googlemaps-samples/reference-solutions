# AGENTS.md — Store Locator (`react18-vite`)

This workspace implements the **Multi-Branch Store, ATM & Inventory Locator** using **React 18 + Vite + TypeScript + `@vis.gl/react-google-maps`**.

## Modern Google Maps Platform APIs Used

- **Map & Context (`@vis.gl/react-google-maps`)**: `<APIProvider version="weekly">`, `<Map mapId="DEMO_MAP_ID" internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}>`, `<AdvancedMarker>`, `<InfoWindow>`, `useMap`, `useMapsLibrary`.
- **Markers & Clustering**: `google.maps.marker.AdvancedMarkerElement` (listening on `'gmp-click'` with `gmpClickable: true`) managed by `@googlemaps/markerclusterer` (`MarkerClusterer` + `SuperClusterAlgorithm` + custom `AdvancedMarkerElement` cluster renderer).
- **Places API (New)**:
  - `Place.searchByText()` for live NYC branch discovery (`regularOpeningHours.weekdayDescriptions` is inspected; never call beta-only `place.isOpen()` on the `weekly` channel).
  - `AutocompleteSuggestion.fetchAutocompleteSuggestions()` + `AutocompleteSessionToken` + `Place.fetchFields()` for starting-location search (or `PlaceAutocompleteElement` mounted imperatively via `useRef` + `useEffect` listening for `gmp-select` if using the Web Component widget).
- **Routes API**:
  - `RouteMatrix.computeRouteMatrix()` for calculating travel durations and distances to all candidate branches.
  - `Route.computeRoutes()` + `route.createPolylines()` for fallback matrix routing and rendering the active route polyline.
- **Geocoding & Geometry**: `Geocoder.geocode()` for manual address submission fallback and `geometry.spherical.computeDistanceBetween()` for distance sorting.

## Key Implementation Files

- `index.html` — HTML entry point and fonts.
- `vite.config.ts` — Vite + React plugin config bound to `127.0.0.1`.
- `tsconfig.json` — TypeScript config resolving `@types/google.maps` and Vite types.
- `src/types/locator.ts` — Domain interfaces (`BranchLocation`, `RouteMetrics`, `ActiveRouteInfo`, `OriginPoint`).
- `src/utils/branchClassifier.ts` — Deterministic branch classification, service tag mapping, and formatting helpers.
- `src/hooks/useBranchDiscovery.ts` — Live NYC branch search via `Place.searchByText`.
- `src/hooks/useOriginAutocomplete.ts` — Debounced `AutocompleteSuggestion` + `AutocompleteSessionToken` + `Geocoder` fallback.
- `src/hooks/useRouteMatrix.ts` — `RouteMatrix.computeRouteMatrix` with `Route.computeRoutes` fallback.
- `src/hooks/useActiveRoute.ts` — `Route.computeRoutes` + `createPolylines()` imperative overlay management via `useRef`.
- `src/components/HeaderBar.tsx` — Origin search bar, autocomplete dropdown, quick presets, travel mode selector, and "Route to Fastest" CTA.
- `src/components/Sidebar.tsx` — Branch type/service filters, route summary banner, and scrollable branch cards.
- `src/components/LocatorMap.tsx` — `<Map>` container, `MarkerClusterer`, custom `AdvancedMarkerElement` pins, origin pin, `<InfoWindow>`, and legend.
- `src/App.tsx` — Top-level state coordination and `<APIProvider>` setup.
- `src/styles/app.css` — Viewport-locked split-screen layout and marker styling.

## Mandatory Agent Guardrails

1. **NEVER** introduce deprecated or disabled Google Maps Platform APIs:
   - No `google.maps.Marker` (use `AdvancedMarkerElement` / `<AdvancedMarker>`).
   - No `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService` (use `Place`, `PlaceAutocompleteElement`, `AutocompleteSuggestion`).
   - No `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` (use `Route.computeRoutes` and `RouteMatrix.computeRouteMatrix`).
   - No `google.maps.visualization.HeatmapLayer` or `google.maps.drawing`.
   - No banned wrapper packages (`@react-google-maps/api`, `google-map-react`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, `@googlemaps/extended-component-library`).
   - No `@googlemaps/react` (requires React 19+; this sample is pinned to React 18).
2. **NEVER** hardcode API keys or fake place ratings/reviews/hours. Always read `import.meta.env.VITE_GOOGLE_MAPS_API_KEY`.
3. **NEVER** use `innerHTML`, `outerHTML`, or `insertAdjacentHTML` when constructing custom `AdvancedMarkerElement` DOM nodes; always use `document.createElement()`, `document.createElementNS()`, and `textContent`.
4. **NEVER** shadow JavaScript's global `Map` constructor when importing `{ Map }` from `@vis.gl/react-google-maps` (alias as `Map as GoogleMap` and use `Record<string, T>` dictionaries).
5. **ALWAYS** preserve `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}` and `mapId="DEMO_MAP_ID"` on `<Map>`.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `store-locator` — Multi-Branch Store, ATM & Inventory Locator (Local Discovery & Storefronts)
- **Framework:** `react18-vite` (React 18 + Vite + TypeScript (@vis.gl/react-google-maps))
- **Transport Mode:** Client JS SDK
- **API Key Tier:** Maps Demo Key supported (prototyping only)
- **Environment Variable:** `VITE_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `geocoding`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** `@googlemaps/markerclusterer`

### Key Implementation Files

- **Map & Markers:** [`src/components/LocatorMap.tsx`](./src/components/LocatorMap.tsx)
- **Places, Routes & Geo Services:** [`src/hooks/useActiveRoute.ts`](./src/hooks/useActiveRoute.ts), [`src/hooks/useBranchDiscovery.ts`](./src/hooks/useBranchDiscovery.ts), [`src/hooks/useOriginAutocomplete.ts`](./src/hooks/useOriginAutocomplete.ts), [`src/hooks/useRouteMatrix.ts`](./src/hooks/useRouteMatrix.ts)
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
