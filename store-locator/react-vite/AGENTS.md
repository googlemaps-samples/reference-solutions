# AGENTS.md — Coding Agent Guidelines (`react-vite` Store Locator)

## Modern Google Maps Platform APIs Used

This React 19 + Vite + TypeScript application uses `@googlemaps/react` and modern, zero-deprecation Google Maps Platform SDKs:

- **Initialization & Loading**: `<MapsSetup>` (`solutionChannel: 'gmp_git_agentsamples_v1.0.0'`, `v: 'weekly'`) and `<MapsLibraryLoader>` + `useMapsLibrary()` from `@googlemaps/react` inside `MapsErrorBoundary`.
- **2D Map & Usage Attribution**: `<gmp-map mapId="DEMO_MAP_ID" internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']} />` (camelCase JSX properties only; never hyphenated attributes).
- **Markers & Clustering**: `AdvancedMarkerElement` (`importLibrary('marker')`) with custom DOM elements via `marker.append(...)` and `gmp-click` event listeners (`gmpClickable: true`), clustered with `@googlemaps/markerclusterer` (`MarkerClusterer` + `SuperClusterAlgorithm`).
- **Places API (New)**: `Place.searchByText` for live NYC branch discovery, `AutocompleteSuggestion.fetchAutocompleteSuggestions` + `AutocompleteSessionToken` + `Place.fetchFields` for starting location search, and `regularOpeningHours.weekdayDescriptions` on the `weekly` channel (never beta-only `place.isOpen()`).
- **Routes API & Geocoding**: `RouteMatrix.computeRouteMatrix` and `Route.computeRoutes` + `route.createPolylines()` (`importLibrary('routes')`), with `Geocoder` (`importLibrary('geocoding')`) fallback and `spherical.computeDistanceBetween` (`importLibrary('geometry')`).

## Key Implementation Files

- `src/App.tsx`: Root `<MapsSetup>`, missing-key screen, `<MapsErrorBoundary>`, and `<MapsLibraryLoader>`.
- `src/types/locator.ts`: Domain types, NYC presets, branch/service metadata, and travel mode mapping.
- `src/services/placesService.ts`: Live `Place.searchByText` queries and deterministic branch classification.
- `src/services/routesService.ts`: `RouteMatrix.computeRouteMatrix` ranking and `Route.computeRoutes` polyline computation.
- `src/components/StoreLocatorWorkspace.tsx`: StrictMode-safe orchestration of branch loading, filtering, matrix ranking, and active route state.
- `src/components/AppHeader.tsx`: 64px top bar with origin search, travel mode selector, and "Route to Fastest" CTA.
- `src/components/OriginSearchBox.tsx`: Places API (New) Autocomplete input, prediction dropdown, presets, and `Geocoder` fallback.
- `src/components/BranchSidebar.tsx`: Branch type/service filter chips, route summary banner, and scrollable branch cards.
- `src/components/StoreMap.tsx`: `<gmp-map>`, `AdvancedMarkerElement` pins, `MarkerClusterer`, `InfoWindow`, route polylines, and map legend.
- `src/index.css`: Viewport-locked split-screen layout (`height: 100vh; overflow: hidden;`) and custom marker styles.

## Non-Negotiable Rules for Future Agents

1. **NEVER introduce deprecated or disabled Google Maps Platform APIs**:
   - Never use `google.maps.Marker` (use `AdvancedMarkerElement`).
   - Never use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService` (use `PlaceAutocompleteElement` / `AutocompleteSuggestion` / `Place`).
   - Never use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` (use `Route.computeRoutes` / `RouteMatrix.computeRouteMatrix`).
   - Never use `google.maps.visualization.HeatmapLayer` or `google.maps.drawing`.
   - Never use `PinElement.element` or `PinElement.glyph` (use `PinElement` directly with `glyphText`/`glyphSrc`, or `marker.append(htmlElement)`).
2. **NEVER install banned wrapper packages**:
   - Do not install `@vis.gl/react-google-maps`, `google-map-react`, `@react-google-maps/api`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, or `@googlemaps/extended-component-library` (`<gmpx-*>`).
3. **NEVER call CORS-blocked REST endpoints from browser `fetch()`**:
   - Always use Maps JS SDK libraries via `useMapsLibrary(...)`.
4. **Preserve security & ToS compliance**:
   - Never hardcode API keys or use `innerHTML` / `outerHTML` / `insertAdjacentHTML` / `document.write`.
   - Never fabricate fake ratings, reviews, or opening hours.
   - Keep `internalUsageAttributionIds` and `solutionChannel` set to `gmp_git_agentsamples_v1.0.0`.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `store-locator` — Multi-Branch Store, ATM & Inventory Locator (Local Discovery & Storefronts)
- **Framework:** `react-vite` (React 19 + Vite + TypeScript (@googlemaps/react))
- **Transport Mode:** Client JS SDK
- **API Key Tier:** Maps Demo Key supported (prototyping only)
- **Environment Variable:** `VITE_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `geocoding`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** `@googlemaps/markerclusterer`

### Key Implementation Files

- **Map & Markers:** [`src/components/StoreMap.tsx`](./src/components/StoreMap.tsx)
- **Places, Routes & Geo Services:** [`src/components/OriginSearchBox.tsx`](./src/components/OriginSearchBox.tsx), [`src/services/routesService.ts`](./src/services/routesService.ts)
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
npx vite preview --host 127.0.0.1 --port 4172 --strictPort
```

### Navigation & Sibling Implementations

- **Parent Solution:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../verification_report.md`](../verification_report.md)
- **Catalog Routers:** [`../../AGENTS.md`](../../AGENTS.md) · [`../../BY_API.md`](../../BY_API.md) · [`../../BY_FRAMEWORK.md`](../../BY_FRAMEWORK.md) · [`../../INDEX.md`](../../INDEX.md)
- **Other Frameworks:** [`static-vanilla-js`](../static-vanilla-js/AGENTS.md), [`react18-vite`](../react18-vite/AGENTS.md), [`nextjs`](../nextjs/AGENTS.md), [`sveltekit`](../sveltekit/AGENTS.md), [`vue-vite`](../vue-vite/AGENTS.md), [`angular`](../angular/AGENTS.md), [`python-fastapi`](../python-fastapi/AGENTS.md), [`nodejs-web`](../nodejs-web/AGENTS.md)
<!-- END GMP-AGENT-REFERENCE -->
