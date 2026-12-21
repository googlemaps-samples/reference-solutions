# AGENTS.md — React 19 + Vite + TypeScript (`@googlemaps/react`)

This workspace implements the **Multi-Day Trip Itinerary Planner, Hotels & Time Zone Hub** using React 19, Vite, TypeScript, and `@googlemaps/react`.

## Modern Google Maps Platform APIs Used

- **React 19 Bindings (`@googlemaps/react`):** `<MapsSetup>` (self-closing, with `solutionChannel: 'gmp_git_agentsamples_v1.0.0'`), `<MapsLibraryLoader>`, `useMapsLibrary()`, and native `<gmp-*>` web components with camelCase JSX props (`mapId="DEMO_MAP_ID"`, `internalUsageAttributionIds={ATTRIBUTION_IDS}`).
- **2D Map & Markers (`maps`, `marker`):** `<gmp-map>`, `<gmp-advanced-marker>` (`gmpClickable`, `ongmp-click`), `InfoWindow` (built with `document.createElement` / `textContent` only), and `Polyline`.
- **Places API (New) (`places`):** `<gmp-place-autocomplete>` listening to `ongmp-select` (`event.placePrediction.toPlace()` + `place.fetchFields()`), `Place.searchByText`, `Place.searchNearby`, and `Photo.getURI()` with author attributions.
- **Routes API (`routes`):** `Route.computeRoutes` with `optimizeWaypointOrder`, `optimizedIntermediateWaypointIndices`, and `route.createPolylines()`.
- **Street View & Geometry (`streetView`, `geometry`, `core`):** `StreetViewService.getPanorama`, `StreetViewPanorama`, `spherical.computeHeading`, and `LatLngBounds`.
- **Time Zone API:** Local Vite dev/preview middleware (`/api/timezone` in `vite.config.ts`) calling `maps.googleapis.com/maps/api/timezone/json` with graceful fallback to `Place.utcOffsetMinutes`.
- **Usage Attribution:** `gmp_git_agentsamples_v1.0.0` passed via `MAPS_OPTIONS.solutionChannel`, `ATTRIBUTION_IDS` on `<gmp-map>`, `<gmp-place-autocomplete>`, `Place.searchByText`, `Place.searchNearby`, and `Route.computeRoutes`.

## Key Implementation Files

- `src/App.tsx`: Root `<MapsSetup />`, `<MapsErrorBoundary>`, and `<MapsLibraryLoader>` shell.
- `src/constants/maps.ts`: Module-scope stable constants (`MAPS_OPTIONS`, `MAPS_LIBRARIES`, `ATTRIBUTION_IDS`, `DESTINATION_PRESETS`, `DAY_META`).
- `src/types/itinerary.ts`: Shared TypeScript types for places, multi-day stops, routes, and time zones.
- `src/services/placesService.ts`: Places API (New) Text Search and Nearby Search helpers.
- `src/services/routesService.ts`: Multi-stop `Route.computeRoutes` & waypoint optimization helper.
- `src/services/timezoneService.ts`: Destination clock formatter & `/api/timezone` client with `utcOffsetMinutes` fallback.
- `src/components/PlannerWorkspace.tsx`: Main state coordinator for Tokyo seeding, Day 1/Day 2 tabs, discovery, routing, and Street View selection.
- `src/components/HeaderBar.tsx`: Top header bar with `<gmp-place-autocomplete>`, quick destination selector, and ticking Time Zone Hub.
- `src/components/ItineraryPanel.tsx`: Day 1/Day 2 tabs, travel mode selector, Optimize Order button, route summary bar, and numbered stop controls.
- `src/components/DiscoveryPanel.tsx`: Attractions / Restaurants / Hotels category tabs and live Places cards.
- `src/components/MapWorkspace.tsx`: `<gmp-map>`, numbered day-colored `<gmp-advanced-marker>` pins, polylines, and `InfoWindow`.
- `src/components/StreetViewPanel.tsx`: Docked `StreetViewPanorama` + `StreetViewService` preview panel.
- `vite.config.ts`: `127.0.0.1` Vite config and `/api/timezone` server/preview middleware.

## Strict Non-Deprecation & Security Rules for Coding Agents

1. **NEVER** introduce deprecated GMP APIs: `google.maps.Marker`, `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, `AutocompleteService`, `gmp-placeselect`, `DirectionsService`, `DirectionsRenderer`, `DistanceMatrixService`, `google.maps.visualization.HeatmapLayer`, or `google.maps.drawing`.
2. **NEVER** install `@vis.gl/react-google-maps`, `google-map-react`, `@react-google-maps/api`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, or `@googlemaps/extended-component-library` (`<gmpx-*>`).
3. **NEVER** wrap children inside `<MapsSetup>`, NEVER use kebab-case JSX props (`map-id`) on `<gmp-*>`, and NEVER pass inline object/array literals or unmemoized callbacks to `<gmp-*>` elements.
4. **NEVER** hardcode API keys, use `innerHTML`, or call `places.googleapis.com` / `routes.googleapis.com` via browser `fetch()`.
5. **NEVER** hardcode fake ratings, reviews, or opening hours — always source live place data from Google Maps Platform APIs.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `itinerary-planner` — Multi-Day Trip Itinerary Planner, Hotels & Time Zone Hub (Travel, Navigation & Itineraries)
- **Framework:** `react-vite` (React 19 + Vite + TypeScript (@googlemaps/react))
- **Transport Mode:** Client + Local Proxy (Vite Middleware)
- **API Key Tier:** Billed Google Cloud key required (Time Zone API)
- **Environment Variable:** `VITE_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `geometry`, `maps`, `marker`, `places`, `routes`, `streetView`
- **Geo Libraries:** None
- **Server `/api/*` Proxy Routes:** `/api/timezone`
- **Deploy Note:** `/api/*` routes are served by Vite dev/preview middleware in `vite.config.ts`; port them to serverless/backend endpoints before deploying `dist/` to static hosting.

### Key Implementation Files

- **Map & Markers:** [`src/components/MapWorkspace.tsx`](./src/components/MapWorkspace.tsx), [`src/components/StreetViewPanel.tsx`](./src/components/StreetViewPanel.tsx)
- **Places, Routes & Geo Services:** [`src/components/HeaderBar.tsx`](./src/components/HeaderBar.tsx), [`src/services/timezoneService.ts`](./src/services/timezoneService.ts)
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
