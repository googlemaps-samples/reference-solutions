# Agent Guidelines — `react-vite` (Rideshare Booking, Fare Estimator & Live Driver Tracking)

## Stack & Modern Google Maps Platform APIs Used

This standalone application uses **React 19 + Vite + TypeScript + `@googlemaps/react`** with strictly modern, zero-deprecation Google Maps Platform Web Components and APIs:

- **Loader & Custom Elements (`@googlemaps/react`):**
  - Self-closing `<MapsSetup options={MAPS_OPTIONS} />` with `solutionChannel: 'gmp_git_agentsamples_v1.0.0'`
  - `<MapsLibraryLoader libraries={['core', 'maps', 'marker', 'places', 'routes', 'geometry']}>` wrapped in `<MapsErrorBoundary>`
  - `<gmp-map>` (`google.maps.MapElement`) with `mapId="DEMO_MAP_ID"` and `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`
  - `<gmp-advanced-marker>` (`AdvancedMarkerElement`) for pickup, drop-off, candidate drivers, and live animated driver vehicle
  - `<gmp-place-autocomplete>` (`PlaceAutocompleteElement`) listening to `ongmp-select` (`event.placePrediction.toPlace()` + `place.fetchFields()`)
- **Places API (New):**
  - `POST /api/places/search` proxying `https://places.googleapis.com/v1/places:searchText` with `X-Goog-FieldMask`
  - Client fallback via `Place.searchByText()` (`useMapsLibrary('places')`)
- **Routes API v2:**
  - `POST /api/routes/compute` proxying `https://routes.googleapis.com/directions/v2:computeRoutes` (`TRAFFIC_AWARE_OPTIMAL`, `FUEL_EFFICIENT`, `FUEL_CONSUMPTION`)
  - `POST /api/routes/matrix` proxying `https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix`
  - Client fallback via `Route.computeRoutes()` (`useMapsLibrary('routes')`)
- **Geometry Library:**
  - `encoding.decodePath`, `spherical.computeDistanceBetween`, `spherical.computeHeading`, and `spherical.interpolate` (`useMapsLibrary('geometry')`)

## Key Implementation Files

- `package.json` — Dependencies and build/typecheck/preview scripts.
- `vite.config.ts` — `127.0.0.1`-bound Vite dev/preview server with security headers and `/api/places/search`, `/api/routes/compute`, and `/api/routes/matrix` proxy middleware.
- `src/App.tsx` — Root `<MapsSetup>`, `<MapsLibraryLoader>`, Los Angeles pre-seeding, route/matrix orchestration, and `requestAnimationFrame` driver simulation.
- `src/services/rideshareApi.ts` — API calls, fallbacks, eco-savings calculation, itemized fare estimation, and path interpolation.
- `src/components/RideshareMap.tsx` — `<gmp-map>`, `<gmp-advanced-marker>`, `Polyline` management via `useRef`, and floating map legend.
- `src/components/TripSidebar.tsx` — Places Autocomplete fields, route comparison cards, emission selector, fare cards, and driver ETA telemetry.
- `src/components/PlaceAutocompleteInput.tsx` — `<gmp-place-autocomplete>` custom element integration.
- `src/components/MapsErrorBoundary.tsx` — Error boundary for Maps library load errors.
- `src/components/RideshareHeader.tsx` — Top 56px navigation/status bar.
- `src/types/rideshare.ts` — Shared TypeScript interfaces.
- `src/styles.css` — Viewport-locked split-screen styles.

## Strict Anti-Deprecation & Security Guardrails

Future coding agents modifying this repository **MUST NEVER**:

1. Introduce deprecated or disabled Google Maps Platform APIs:
   - Never use `google.maps.Marker` (always use `AdvancedMarkerElement` / `<gmp-advanced-marker>`).
   - Never use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, or `AutocompleteService` (always use `PlaceAutocompleteElement` / `<gmp-place-autocomplete>`, `Place.searchByText`, `Place.searchNearby`, or `AutocompleteSuggestion`).
   - Never listen to retired `gmp-placeselect` (always use `gmp-select` / `ongmp-select`).
   - Never use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` (always use `Route.computeRoutes` or Routes API v2 endpoints).
   - Never use `google.maps.visualization.HeatmapLayer` or `google.maps.drawing`.
   - Never use `PinElement.element` or `PinElement.glyph`.
2. Install banned wrapper packages (`google-map-react`, `@react-google-maps/api`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, `@googlemaps/extended-component-library`, or `@vis.gl/react-google-maps` in this React 19 `@googlemaps/react` app).
3. Wrap children inside `<MapsSetup>`, pass kebab-case attributes to `<gmp-*>` elements in standard React mode, pass inline object/array literals or inline `ongmp-*` arrow functions to `<gmp-map>`, or add manual `<script>` tags for Google Maps in `index.html`.
4. Call CORS-restricted `googleapis.com` REST endpoints directly from browser `fetch()`, hardcode API keys, use `innerHTML`/`document.write`, or bind Vite servers to `0.0.0.0`.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `ridesharing-and-tracker` — Rideshare Booking, Fare Estimator & Live Driver Tracking (Logistics, Dispatch & Tracking)
- **Framework:** `react-vite` (React 19 + Vite + TypeScript (@googlemaps/react))
- **Transport Mode:** Client + Local Proxy (Vite Middleware)
- **API Key Tier:** Maps Demo Key supported (prototyping only)
- **Environment Variable:** `VITE_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** None
- **Server `/api/*` Proxy Routes:** `/api/places/search`, `/api/routes/compute`, `/api/routes/matrix`
- **Deploy Note:** `/api/*` routes are served by Vite dev/preview middleware in `vite.config.ts`; port them to serverless/backend endpoints before deploying `dist/` to static hosting.

### Key Implementation Files

- **Map & Markers:** [`src/App.tsx`](./src/App.tsx), [`src/components/RideshareMap.tsx`](./src/components/RideshareMap.tsx)
- **Places, Routes & Geo Services:** [`src/components/PlaceAutocompleteInput.tsx`](./src/components/PlaceAutocompleteInput.tsx), [`src/services/rideshareApi.ts`](./src/services/rideshareApi.ts)
- **Backend API Proxy:** [`vite.config.ts`](./vite.config.ts)
- **App Entry & Config:** [`index.html`](./index.html), [`src/App.tsx`](./src/App.tsx)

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
