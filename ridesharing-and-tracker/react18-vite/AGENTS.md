# Agent Instructions (`react18-vite`)

This standalone sample implements **Rideshare Booking, Fare Estimator & Live Driver Tracking** using **React 18 + Vite + TypeScript + `@vis.gl/react-google-maps`** and strictly modern, zero-deprecation Google Maps Platform APIs.

## Modern Google Maps Platform APIs Used

- **Maps JavaScript API (`@vis.gl/react-google-maps`):** `<APIProvider>`, `<Map>` (aliased as `GoogleMap` to avoid shadowing JS `globalThis.Map`), `mapId="DEMO_MAP_ID"`, and `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}`.
- **Markers:** `<AdvancedMarker>` (`AdvancedMarkerElement`).
- **Places API (New):**
  - `google.maps.places.PlaceAutocompleteElement` imperatively mounted via `useRef` + `useEffect`, listening to `gmp-select` -> `event.placePrediction.toPlace()` -> `place.fetchFields()`.
  - `places.googleapis.com/v1/places:searchText` (via `/api/places/search` BFF proxy) and `Place.searchByText` fallback.
- **Routes API v2:**
  - `routes.googleapis.com/directions/v2:computeRoutes` (via `/api/routes/compute` BFF proxy) with `TRAFFIC_AWARE_OPTIMAL`, `requestedReferenceRoutes: ['FUEL_EFFICIENT']`, `extraComputations: ['FUEL_CONSUMPTION']`, and `vehicleInfo.emissionType`, plus `Route.computeRoutes` fallback.
  - `routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix` (via `/api/routes/matrix` BFF proxy).
- **Maps JS Geometry Library:** `encoding.decodePath`, `spherical.computeDistanceBetween`, `spherical.interpolate`, and `spherical.computeHeading`.

## Key Implementation Files

- `vite.config.ts` — Vite config and BFF proxy middleware (`/api/routes/compute`, `/api/routes/matrix`, `/api/places/search`) for `dev` and `preview` servers.
- `src/App.tsx` — `<APIProvider>` setup and missing `VITE_GOOGLE_MAPS_API_KEY` guard.
- `src/components/RideshareWorkspace.tsx` — Main split-screen layout, trip planner, route comparison, fare estimator, and dispatch orchestrator.
- `src/components/PlaceAutocompleteInput.tsx` — Imperative React 18 wrapper for `PlaceAutocompleteElement` with `gmp-select`.
- `src/components/RideshareMapCanvas.tsx` — `<Map>`, `<AdvancedMarker>` pins, `<RoutePolyline>` overlays, bounds fitting, and floating legend.
- `src/components/RoutePolyline.tsx` — Imperative `google.maps.Polyline` wrapper stored in `useRef`.
- `src/hooks/useDriverAnimation.ts` — Smooth 60fps polyline animation and live ETA countdown.
- `src/services/gmpApi.ts` — BFF API client with Maps JS SDK fallbacks.
- `src/utils/faresAndEco.ts` — Los Angeles seed queries, candidate driver fleet, eco savings math, and fare calculations.
- `src/types/rideshare.ts` — Domain TypeScript interfaces.

## Mandatory Zero-Deprecation Guardrails for Future Edits

1. **NEVER** introduce `google.maps.Marker` or legacy `<Marker>`. Always use `<AdvancedMarker>` / `AdvancedMarkerElement` with `mapId="DEMO_MAP_ID"`.
2. **NEVER** introduce `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, `AutocompleteService`, or the retired `gmp-placeselect` event. Always use `PlaceAutocompleteElement` (`gmp-select`), `AutocompleteSuggestion`, or `Place.searchByText`.
3. **NEVER** introduce `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService`. Always use Routes API v2 (`/api/routes/compute`, `/api/routes/matrix`, or `Route.computeRoutes`).
4. **NEVER** install banned wrappers (`@react-google-maps/api`, `google-map-react`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, `@googlemaps/extended-component-library`).
5. **NEVER** upgrade this project to `@googlemaps/react` unless migrating React to `>=19`. Keep React 18 pinned with `@vis.gl/react-google-maps`.
6. **NEVER** call `googleapis.com` directly from browser `fetch()` — keep REST calls routed through `/api/...` in `vite.config.ts`.
7. **NEVER** hardcode API keys or shadow JavaScript's global `Map` constructor in files importing `{ Map }` from `@vis.gl/react-google-maps`.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `ridesharing-and-tracker` — Rideshare Booking, Fare Estimator & Live Driver Tracking (Logistics, Dispatch & Tracking)
- **Framework:** `react18-vite` (React 18 + Vite + TypeScript (@vis.gl/react-google-maps))
- **Transport Mode:** Client + Local Proxy (Vite Middleware)
- **API Key Tier:** Maps Demo Key supported (prototyping only)
- **Environment Variable:** `VITE_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `geometry`, `maps`, `marker`, `places`, `routes`
- **Geo Libraries:** None
- **Server `/api/*` Proxy Routes:** `/api/places/search`, `/api/routes/compute`, `/api/routes/matrix`
- **Deploy Note:** `/api/*` routes are served by Vite dev/preview middleware in `vite.config.ts`; port them to serverless/backend endpoints before deploying `dist/` to static hosting.

### Key Implementation Files

- **Map & Markers:** [`src/components/RideshareMapCanvas.tsx`](./src/components/RideshareMapCanvas.tsx)
- **Places, Routes & Geo Services:** [`src/components/PlaceAutocompleteInput.tsx`](./src/components/PlaceAutocompleteInput.tsx), [`src/services/gmpApi.ts`](./src/services/gmpApi.ts)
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
npx vite preview --host 127.0.0.1 --port 4179 --strictPort
```

### Navigation & Sibling Implementations

- **Parent Solution:** [`../README.md`](../README.md) · [`../AGENTS.md`](../AGENTS.md) · [`../verification_report.md`](../verification_report.md)
- **Catalog Routers:** [`../../AGENTS.md`](../../AGENTS.md) · [`../../BY_API.md`](../../BY_API.md) · [`../../BY_FRAMEWORK.md`](../../BY_FRAMEWORK.md) · [`../../INDEX.md`](../../INDEX.md)
- **Other Frameworks:** [`static-vanilla-js`](../static-vanilla-js/AGENTS.md), [`react-vite`](../react-vite/AGENTS.md), [`nextjs`](../nextjs/AGENTS.md), [`sveltekit`](../sveltekit/AGENTS.md), [`vue-vite`](../vue-vite/AGENTS.md), [`angular`](../angular/AGENTS.md), [`python-fastapi`](../python-fastapi/AGENTS.md), [`nodejs-web`](../nodejs-web/AGENTS.md)
<!-- END GMP-AGENT-REFERENCE -->
