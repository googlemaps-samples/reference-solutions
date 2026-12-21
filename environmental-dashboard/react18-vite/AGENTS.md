# Agent Instructions — `react18-vite` Environmental Dashboard

## Modern Google Maps Platform APIs Used

This repository strictly uses non-deprecated Google Maps Platform APIs and SDK patterns:

- **React 18 Maps Wrapper:** `@vis.gl/react-google-maps` (`<APIProvider>`, `<Map>`, `<AdvancedMarker>`, `<Pin>`, `useMap`, `useMapsLibrary`)
- **Map Initialization & Attribution:** `mapId="DEMO_MAP_ID"` and `internalUsageAttributionIds={['gmp_git_agentsamples_v1.0.0']}` on `<Map>`
- **Places API (New):**
  - Imperatively mounted `PlaceAutocompleteElement` (`new placesLib.PlaceAutocompleteElement()`) listening to `gmp-select` and calling `event.placePrediction.toPlace().fetchFields(...)`
  - `Place.searchByText()` for resolving the initial Phoenix City Hall seed location
  - Server-side `POST /api/places/search-text` (`places.googleapis.com/v1/places:searchText`) with `X-Goog-FieldMask`
- **Geocoding & Overlays:** `google.maps.Geocoder` for building-click reverse geocoding, `google.maps.ImageMapType` for WebGL-free `US_AQI` raster tile overlays via `/api/air-quality/tiles`, and `google.maps.Rectangle` for Solar building bounding box highlights
- **Environmental Web Services (via `/api/*` Vite BFF proxy):**
  - Weather API (`weather.googleapis.com/v1/currentConditions:lookup`, `forecast/days:lookup`)
  - Air Quality API (`airquality.googleapis.com/v1/currentConditions:lookup`, `mapTypes/{mapType}/heatmapTiles/{zoom}/{x}/{y}`)
  - Pollen API (`pollen.googleapis.com/v1/forecast:lookup`)
  - Solar API (`solar.googleapis.com/v1/buildingInsights:findClosest`)

## Key Implementation Files

- [package.json](package.json) — Pinned React 18 (`^18.3.1`), `@vis.gl/react-google-maps`, TypeScript, and Vite dependencies
- [vite.config.ts](vite.config.ts) — Vite dev/preview server configuration and `/api/*` BFF proxy middleware with `X-Goog-Api-Key`, `X-Goog-FieldMask`, and security headers
- [src/App.tsx](src/App.tsx) — Application shell, `<APIProvider>`, unit/layer/map-type controls, and coordinate-driven environmental data fetching
- [src/components/EnvironmentalMap.tsx](src/components/EnvironmentalMap.tsx) — Interactive 2D `<Map>`, `<AdvancedMarker>`, `Place.searchByText` seed resolution, `Geocoder` building clicks, `ImageMapType` AQI overlay, and Solar bounding box highlight
- [src/components/PlaceAutocompleteBox.tsx](src/components/PlaceAutocompleteBox.tsx) — Imperative React 18 wrapper for `PlaceAutocompleteElement` (`gmp-select`)
- [src/components/EnvironmentalSidebar.tsx](src/components/EnvironmentalSidebar.tsx) — Scrollable left telemetry panel for Location, Weather, 5-Day Forecast, Air Quality, Pollen, and Solar cards
- [src/services/environmentalApi.ts](src/services/environmentalApi.ts) — Typed client fetch wrappers for `/api/*` endpoints
- [src/types/environmental.ts](src/types/environmental.ts) — TypeScript response and state models
- [src/utils/formatters.ts](src/utils/formatters.ts) — Formatting helpers for temperatures, wind, AQI colors, pollen, and solar metrics
- [src/index.css](src/index.css) — Viewport-locked desktop split-screen layout and responsive mobile styles

## Mandatory Rules for Future Agents

1. **NEVER introduce deprecated Google Maps Platform APIs:**
   - NEVER use `google.maps.Marker` or `<Marker>` (use `AdvancedMarkerElement` / `<AdvancedMarker>`).
   - NEVER use `google.maps.places.Autocomplete`, `SearchBox`, `PlacesService`, `AutocompleteService`, or the retired `gmp-placeselect` event (use `PlaceAutocompleteElement` with `gmp-select`, `AutocompleteSuggestion`, or `Place`).
   - NEVER use `DirectionsService`, `DirectionsRenderer`, or `DistanceMatrixService` (use `Route.computeRoutes` or Routes API v2).
   - NEVER use `google.maps.visualization.HeatmapLayer` or `google.maps.drawing`.
2. **NEVER install prohibited legacy React wrapper packages:**
   - Do NOT install `@react-google-maps/api`, `google-map-react`, `use-places-autocomplete`, `@googlemaps/react-wrapper`, `@googlemaps/extended-component-library` (`<gmpx-*>`), or `@googlemaps/react` (requires React >=19).
3. **Preserve React 18 & Security Constraints:**
   - Keep `PlaceAutocompleteElement` imperatively mounted via `useRef` + `useEffect` (never rely on JSX object attribute serialization in React 18).
   - Do NOT shadow JavaScript's global `Map` constructor when importing `{ Map }` from `@vis.gl/react-google-maps` (alias as `Map as GoogleMap`).
   - NEVER hardcode API keys or expose them in browser REST/tile URLs; read `VITE_GOOGLE_MAPS_API_KEY` from `.env.local` via `import.meta.env` and Vite server middleware.
   - NEVER use `innerHTML`, `outerHTML`, `document.write`, or `insertAdjacentHTML`; bind servers strictly to `127.0.0.1`.

<!-- BEGIN GMP-AGENT-REFERENCE -->
---

## Quick Reference Metadata (Auto-Extracted)

- **Solution:** `environmental-dashboard` — Hyperlocal Weather, Air Quality, Pollen & Solar Dashboard (Environmental & Civic Intelligence)
- **Framework:** `react18-vite` (React 18 + Vite + TypeScript (@vis.gl/react-google-maps))
- **Transport Mode:** Client + Local Proxy (Vite Middleware)
- **API Key Tier:** Billed Google Cloud key required (Air Quality API, Pollen API, Solar API)
- **Environment Variable:** `VITE_GOOGLE_MAPS_API_KEY` in `.env.local`
- **Detected JS Libraries:** `core`, `geocoding`, `maps`, `marker`, `places`
- **Geo Libraries:** None
- **Server `/api/*` Proxy Routes:** `/api/air-quality/current`, `/api/air-quality/tiles`, `/api/places/search-text`, `/api/pollen/forecast`, `/api/solar/building-insights`, `/api/weather/current`, `/api/weather/forecast`
- **Deploy Note:** `/api/*` routes are served by Vite dev/preview middleware in `vite.config.ts`; port them to serverless/backend endpoints before deploying `dist/` to static hosting.

### Key Implementation Files

- **Map & Markers:** [`src/components/EnvironmentalMap.tsx`](./src/components/EnvironmentalMap.tsx)
- **Places, Routes & Geo Services:** [`src/components/EnvironmentalMap.tsx`](./src/components/EnvironmentalMap.tsx), [`src/components/PlaceAutocompleteBox.tsx`](./src/components/PlaceAutocompleteBox.tsx), [`src/services/environmentalApi.ts`](./src/services/environmentalApi.ts)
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
