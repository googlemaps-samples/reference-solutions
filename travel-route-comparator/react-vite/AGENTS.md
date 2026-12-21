# Agent Guidelines (`react-vite` — Travel Route Comparator)

This standalone application uses **React 19 + Vite + TypeScript** with [`@googlemaps/react`](https://www.npmjs.com/package/@googlemaps/react) and modern Google Maps Platform Web Components & JS SDK libraries.

## Modern Google Maps Platform APIs Used

- **Loader & React 19 Bindings**: `<MapsSetup>` (self-closing, `solutionChannel: 'gmp_git_agentsamples_v1.0.0'`), `<MapsLibraryLoader>` wrapped in `<MapsErrorBoundary>`, and `useMapsLibraries` / `useMapsLibrary`.
- **Maps & Layers**: `<gmp-map>` (`mapId="DEMO_MAP_ID"`, `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`), `BicyclingLayer`, and `Polyline` via `route.createPolylines()`.
- **Markers**: `<gmp-advanced-marker>` (with JSX children for Origin, Destination, and Elevation Hover pins).
- **Places API (New)**: `<gmp-place-autocomplete>` listening to `ongmp-select` (`event.placePrediction.toPlace()` + `place.fetchFields()`), and `Place.searchByText()` for seeded endpoints.
- **Routes API**: `Route.computeRoutes()` (`importLibrary('routes')`) with `travelMode` (`DRIVING`, `BICYCLING`, `WALKING`, `TRANSIT`), `routeModifiers`, `computeAlternativeRoutes`, `extraComputations`, and `requestedReferenceRoutes: ['FUEL_EFFICIENT']`.
- **Elevation API**: `ElevationService.getElevationAlongPath()` (`importLibrary('elevation')`) with 64 samples along downsampled route paths.

## Strict Zero-Deprecation Rules for Future Agents

NEVER introduce any of the following deprecated, retired, or banned APIs/patterns:
1. NEVER use `google.maps.Marker` — use `<gmp-advanced-marker>` or `AdvancedMarkerElement`.
2. NEVER use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService` — use `<gmp-place-autocomplete>`, `Place.searchByText`, or `AutocompleteSuggestion`.
3. NEVER listen to `gmp-placeselect` — use `ongmp-select` (`gmp-select`).
4. NEVER use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` — use `Route.computeRoutes()`.
5. NEVER install `@vis.gl/react-google-maps`, `@react-google-maps/api`, `google-map-react`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, or `@googlemaps/extended-component-library` (`<gmpx-*>`).
6. NEVER call `routes.googleapis.com` or `places.googleapis.com` directly via browser `fetch()`.
7. NEVER pass kebab-case attributes (e.g., `map-id`) on `<gmp-*>` JSX elements, NEVER wrap children inside `<MapsSetup>`, and NEVER hardcode API keys or fake place data.

## Key Implementation Files

- `index.html`: App HTML shell (no manual Maps `<script>` tag).
- `vite.config.ts`: Vite server/preview config bound to `127.0.0.1` with security headers.
- `src/constants/maps.ts`: Module-scope constants (`MAPS_OPTIONS`, `LIBRARIES`, `ATTRIBUTION_IDS`, `INITIAL_CENTER`).
- `src/types/routing.ts`: Shared TypeScript interfaces for endpoints, route options, and elevation samples.
- `src/services/places.ts`: `Place.searchByText()` seeded endpoint resolver.
- `src/services/routes.ts`: `Route.computeRoutes()` multi-modal routing & eco/toll/highway modifiers.
- `src/services/elevation.ts`: `ElevationService.getElevationAlongPath()` terrain profile fetcher.
- `src/utils/formatters.ts`: Duration, distance, toll, fuel, and elevation-gain/slope calculations.
- `src/components/MapsErrorBoundary.tsx`: React ErrorBoundary around `<MapsLibraryLoader>`.
- `src/components/RouteWorkspace.tsx`: Top-level state orchestration across endpoints, travel modes, and elevation sync.
- `src/components/SidebarControls.tsx`: `<gmp-place-autocomplete>` pickers, 4-mode selector, modifiers, and route cards.
- `src/components/RouteMapView.tsx`: `<gmp-map>`, `<gmp-advanced-marker>` pins, `BicyclingLayer`, and `Polyline` overlays.
- `src/components/ElevationProfilePanel.tsx`: Interactive SVG elevation & slope chart synchronized with map hover marker.
- `src/styles/app.css`: Viewport-locked desktop split-screen and mobile responsive layout.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `travel-route-comparator` — Multi-Modal Commute Comparator & Trail Elevation Tracker (Travel, Navigation & Itineraries)
- **Framework:** `react-vite` (React 19 + Vite + TypeScript (@googlemaps/react))
- **Transport Mode:** Client JS SDK
- **API Key Tier:** Billed Google Cloud key required (Elevation API (REST))
- **Environment Variable:** `VITE_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `elevation`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** None

### Key Implementation Files

- **Map & Markers:** [`src/components/RouteMapView.tsx`](./src/components/RouteMapView.tsx)
- **Places, Routes & Geo Services:** [`src/components/RouteWorkspace.tsx`](./src/components/RouteWorkspace.tsx), [`src/components/SidebarControls.tsx`](./src/components/SidebarControls.tsx), [`src/services/elevation.ts`](./src/services/elevation.ts)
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
